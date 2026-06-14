const { query } = require('../../config/database');
const { generateInvoiceNumber } = require('../utils/helpers');
const { sendSMS } = require('../services/smsService');
const logger = require('../utils/logger');

// ── INVOICES ──

const listInvoices = async (req, res) => {
  try {
    const { customer_id, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    let conditions = [];
    let params = [];
    let idx = 1;

    if (customer_id) { conditions.push(`i.customer_id = $${idx++}`); params.push(customer_id); }
    if (status) { conditions.push(`i.status = $${idx++}`); params.push(status); }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const countResult = await query(`SELECT COUNT(*) FROM invoices i ${where}`, params);
    params.push(parseInt(limit), offset);

    const result = await query(
      `SELECT i.*, c.name as customer_name, c.phone as customer_phone,
              c.customer_code, p.name as package_name
       FROM invoices i
       LEFT JOIN customers c ON i.customer_id = c.id
       LEFT JOIN packages p ON i.package_id = p.id
       ${where}
       ORDER BY i.created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      params
    );

    res.json({
      invoices: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    });
  } catch (err) {
    logger.error('List invoices error:', err);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
};

const getInvoice = async (req, res) => {
  try {
    const result = await query(
      `SELECT i.*, c.name as customer_name, c.phone as customer_phone,
              c.address as customer_address, c.customer_code, p.name as package_name
       FROM invoices i
       LEFT JOIN customers c ON i.customer_id = c.id
       LEFT JOIN packages p ON i.package_id = p.id
       WHERE i.id = $1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Invoice not found' });
    const payments = await query(
      'SELECT * FROM payments WHERE invoice_id=$1 ORDER BY paid_at DESC',
      [req.params.id]
    );
    res.json({ ...result.rows[0], payments: payments.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch invoice' });
  }
};

const createInvoice = async (req, res) => {
  try {
    const { customer_id, package_id, amount, discount, due_date, notes,
            billing_period_start, billing_period_end } = req.body;
    if (!customer_id || !amount || !due_date) {
      return res.status(400).json({ error: 'Customer, amount, and due date required' });
    }
    const tax = parseFloat(amount) * (parseFloat(process.env.VAT_PERCENT || 0) / 100);
    const total = parseFloat(amount) - parseFloat(discount || 0) + tax;
    const invoice_number = await generateInvoiceNumber();
    const result = await query(
      `INSERT INTO invoices (invoice_number,customer_id,package_id,amount,discount,tax,total,due_date,
        notes,billing_period_start,billing_period_end,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [invoice_number, customer_id, package_id, amount, discount || 0, tax, total,
       due_date, notes, billing_period_start, billing_period_end, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    logger.error('Create invoice error:', err);
    res.status(500).json({ error: 'Failed to create invoice' });
  }
};

// ── PAYMENTS ──

const listPayments = async (req, res) => {
  try {
    const { customer_id, method, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    let conditions = [];
    let params = [];
    let idx = 1;

    if (customer_id) { conditions.push(`p.customer_id = $${idx++}`); params.push(customer_id); }
    if (method) { conditions.push(`p.method = $${idx++}`); params.push(method); }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const countResult = await query(`SELECT COUNT(*) FROM payments p ${where}`, params);
    params.push(parseInt(limit), offset);

    const result = await query(
      `SELECT p.*, c.name as customer_name, c.customer_code,
              u.name as collected_by_name
       FROM payments p
       LEFT JOIN customers c ON p.customer_id = c.id
       LEFT JOIN users u ON p.collected_by = u.id
       ${where}
       ORDER BY p.paid_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      params
    );

    res.json({
      payments: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
};

const recordPayment = async (req, res) => {
  try {
    const { invoice_id, customer_id, amount, method, transaction_id, notes } = req.body;
    if (!customer_id || !amount || !method) {
      return res.status(400).json({ error: 'Customer, amount, and method required' });
    }

    const payResult = await query(
      `INSERT INTO payments (invoice_id,customer_id,amount,method,transaction_id,notes,collected_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [invoice_id, customer_id, amount, method, transaction_id, notes, req.user.id]
    );

    const payment = payResult.rows[0];

    // Update invoice status if invoice_id provided
    if (invoice_id) {
      await query(
        `UPDATE invoices SET status='paid', paid_at=NOW(), updated_at=NOW() WHERE id=$1`,
        [invoice_id]
      );
    }

    // Update customer balance and last_payment_at
    await query(
      `UPDATE customers SET
         balance = balance + $1,
         last_payment_at = NOW(),
         status = CASE WHEN status = 'suspended' AND balance + $1 >= 0 THEN 'active' ELSE status END,
         updated_at = NOW()
       WHERE id = $2`,
      [amount, customer_id]
    );

    // Extend expiry by billing cycle
    await query(
      `UPDATE customers SET
         expires_at = CASE
           WHEN p.billing_cycle = 'monthly' THEN expires_at + INTERVAL '1 month'
           WHEN p.billing_cycle = 'yearly' THEN expires_at + INTERVAL '1 year'
           ELSE expires_at
         END
       FROM packages p
       WHERE customers.package_id = p.id AND customers.id = $1`,
      [customer_id]
    );

    // Send payment confirmation SMS
    const customer = await query('SELECT * FROM customers WHERE id=$1', [customer_id]);
    const cust = customer.rows[0];
    if (cust && cust.sms_enabled) {
      await sendSMS({
        phone: cust.phone,
        type: 'payment_confirm',
        customer: cust,
        variables: {
          amount,
          invoice: payment.id.substring(0, 8).toUpperCase()
        }
      }).catch(err => logger.warn('Payment SMS failed:', err.message));
    }

    await query(
      `INSERT INTO activity_log (user_id,entity_type,entity_id,action,details)
       VALUES ($1,'payment',$2,'created',$3)`,
      [req.user.id, payment.id, JSON.stringify({ amount, method })]
    );

    res.status(201).json(payment);
  } catch (err) {
    logger.error('Record payment error:', err);
    res.status(500).json({ error: 'Failed to record payment' });
  }
};

const getPaymentStats = async (req, res) => {
  try {
    const result = await query(`
      SELECT
        SUM(amount) FILTER (WHERE paid_at >= date_trunc('month', NOW())) as this_month,
        SUM(amount) FILTER (WHERE paid_at >= date_trunc('month', NOW()) - INTERVAL '1 month'
                            AND paid_at < date_trunc('month', NOW())) as last_month,
        SUM(amount) FILTER (WHERE paid_at >= date_trunc('year', NOW())) as this_year,
        COUNT(*) FILTER (WHERE paid_at >= date_trunc('month', NOW())) as count_this_month,
        SUM(amount) FILTER (WHERE method='bkash' AND paid_at >= date_trunc('month', NOW())) as bkash,
        SUM(amount) FILTER (WHERE method='nagad' AND paid_at >= date_trunc('month', NOW())) as nagad,
        SUM(amount) FILTER (WHERE method='cash' AND paid_at >= date_trunc('month', NOW())) as cash
      FROM payments WHERE status='completed'
    `);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
};

module.exports = {
  listInvoices, getInvoice, createInvoice,
  listPayments, recordPayment, getPaymentStats
};
