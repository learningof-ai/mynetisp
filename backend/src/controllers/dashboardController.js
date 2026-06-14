const { query } = require('../../config/database');
const { generateInsights } = require('../services/aiService');
const logger = require('../utils/logger');

const getDashboard = async (req, res) => {
  try {
    const [customers, billing, tickets, sms, recentActivity, zoneStats] = await Promise.all([
      // Customer stats
      query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status='active') as active,
          COUNT(*) FILTER (WHERE status='suspended') as suspended,
          COUNT(*) FILTER (WHERE status='expired') as expired,
          COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW())) as new_this_month,
          COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW()) - INTERVAL '1 month'
                           AND created_at < date_trunc('month', NOW())) as new_last_month
        FROM customers WHERE status != 'terminated'
      `),
      // Billing stats
      query(`
        SELECT
          COALESCE(SUM(amount) FILTER (WHERE paid_at >= date_trunc('month', NOW())), 0) as revenue_this_month,
          COALESCE(SUM(amount) FILTER (WHERE paid_at >= date_trunc('month', NOW()) - INTERVAL '1 month'
                            AND paid_at < date_trunc('month', NOW())), 0) as revenue_last_month,
          COALESCE(SUM(amount) FILTER (WHERE method='bkash' AND paid_at >= date_trunc('month', NOW())), 0) as bkash_this_month,
          COALESCE(SUM(amount) FILTER (WHERE method='nagad' AND paid_at >= date_trunc('month', NOW())), 0) as nagad_this_month,
          COALESCE(SUM(amount) FILTER (WHERE method='cash' AND paid_at >= date_trunc('month', NOW())), 0) as cash_this_month
        FROM payments WHERE status='completed'
      `),
      // Ticket stats
      query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status='open') as open,
          COUNT(*) FILTER (WHERE status='in_progress') as in_progress,
          COUNT(*) FILTER (WHERE priority='critical') as critical,
          COUNT(*) FILTER (WHERE ai_classified=true AND created_at >= date_trunc('month', NOW())) as ai_handled_month
        FROM tickets WHERE created_at >= NOW() - INTERVAL '30 days'
      `),
      // SMS stats this month
      query(`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status='sent') as sent,
          COUNT(*) FILTER (WHERE status='failed') as failed
        FROM sms_log WHERE created_at >= date_trunc('month', NOW())
      `),
      // Recent activity
      query(`
        SELECT
          a.action, a.entity_type, a.created_at, a.details,
          u.name as user_name
        FROM activity_log a
        LEFT JOIN users u ON a.user_id = u.id
        ORDER BY a.created_at DESC LIMIT 15
      `),
      // Zone stats
      query(`
        SELECT z.name, z.id,
               COUNT(c.id) as total_customers,
               COUNT(c.id) FILTER (WHERE c.status='active') as active_customers,
               COUNT(c.id) FILTER (WHERE c.status='suspended') as suspended_customers
        FROM zones z
        LEFT JOIN customers c ON c.zone_id = z.id
        WHERE z.is_active = true
        GROUP BY z.id, z.name
        ORDER BY z.name
      `)
    ]);

    // Monthly revenue trend (last 6 months)
    const revenueTrend = await query(`
      SELECT
        TO_CHAR(date_trunc('month', paid_at), 'Mon YYYY') as month,
        COALESCE(SUM(amount), 0) as revenue,
        COUNT(*) as transactions
      FROM payments
      WHERE paid_at >= NOW() - INTERVAL '6 months' AND status='completed'
      GROUP BY date_trunc('month', paid_at)
      ORDER BY date_trunc('month', paid_at)
    `);

    // Overdue invoices
    const overdueInvoices = await query(`
      SELECT COUNT(*) as count, COALESCE(SUM(total),0) as amount
      FROM invoices WHERE status='pending' AND due_date < CURRENT_DATE
    `);

    const dashData = {
      customers: customers.rows[0],
      billing: billing.rows[0],
      tickets: tickets.rows[0],
      sms: sms.rows[0],
      revenue_trend: revenueTrend.rows,
      zone_stats: zoneStats.rows,
      overdue: overdueInvoices.rows[0],
      recent_activity: recentActivity.rows,
    };

    res.json(dashData);
  } catch (err) {
    logger.error('Dashboard error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
};

const getAIInsights = async (req, res) => {
  try {
    // Fetch summary data for AI analysis
    const [customers, billing, tickets, overdue] = await Promise.all([
      query(`SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE status='active') as active,
             COUNT(*) FILTER (WHERE status='suspended') as suspended FROM customers WHERE status != 'terminated'`),
      query(`SELECT COALESCE(SUM(amount),0) as this_month FROM payments
             WHERE paid_at >= date_trunc('month', NOW()) AND status='completed'`),
      query(`SELECT COUNT(*) as open FROM tickets WHERE status='open'`),
      query(`SELECT COUNT(*) as count, COALESCE(SUM(total),0) as amount
             FROM invoices WHERE status='pending' AND due_date < CURRENT_DATE`)
    ]);

    const data = {
      total_customers: customers.rows[0].total,
      active_customers: customers.rows[0].active,
      suspended_customers: customers.rows[0].suspended,
      monthly_revenue: billing.rows[0].this_month,
      open_tickets: tickets.rows[0].open,
      overdue_invoices: overdue.rows[0].count,
      overdue_amount: overdue.rows[0].amount,
    };

    const insights = await generateInsights(data);
    res.json({ insights });
  } catch (err) {
    logger.error('AI insights error:', err);
    res.status(500).json({ error: 'Failed to generate insights' });
  }
};

const getReports = async (req, res) => {
  try {
    const { type, from, to } = req.query;
    const startDate = from || new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString().split('T')[0];
    const endDate = to || new Date().toISOString().split('T')[0];

    let result;
    if (type === 'revenue') {
      result = await query(`
        SELECT
          TO_CHAR(paid_at::date, 'YYYY-MM-DD') as date,
          SUM(amount) as total,
          COUNT(*) as transactions,
          method
        FROM payments
        WHERE paid_at::date BETWEEN $1 AND $2 AND status='completed'
        GROUP BY paid_at::date, method
        ORDER BY paid_at::date
      `, [startDate, endDate]);
    } else if (type === 'customers') {
      result = await query(`
        SELECT
          TO_CHAR(created_at::date, 'YYYY-MM-DD') as date,
          COUNT(*) as new_customers,
          status
        FROM customers
        WHERE created_at::date BETWEEN $1 AND $2
        GROUP BY created_at::date, status
        ORDER BY created_at::date
      `, [startDate, endDate]);
    } else if (type === 'tickets') {
      result = await query(`
        SELECT category, priority, status, COUNT(*) as count
        FROM tickets
        WHERE created_at::date BETWEEN $1 AND $2
        GROUP BY category, priority, status
        ORDER BY count DESC
      `, [startDate, endDate]);
    } else if (type === 'sms') {
      result = await query(`
        SELECT type, status, COUNT(*) as count,
               TO_CHAR(created_at::date, 'YYYY-MM-DD') as date
        FROM sms_log
        WHERE created_at::date BETWEEN $1 AND $2
        GROUP BY type, status, created_at::date
        ORDER BY created_at::date
      `, [startDate, endDate]);
    } else {
      return res.status(400).json({ error: 'Invalid report type. Use: revenue, customers, tickets, sms' });
    }

    res.json({ data: result.rows, from: startDate, to: endDate, type });
  } catch (err) {
    logger.error('Reports error:', err);
    res.status(500).json({ error: 'Failed to generate report' });
  }
};

module.exports = { getDashboard, getAIInsights, getReports };
