const cron = require('node-cron');
const { query } = require('../../config/database');
const { sendSMS } = require('./smsService');
const logger = require('../utils/logger');

const startCronJobs = () => {

  // Daily 9:00 AM - Send due reminders
  cron.schedule('0 9 * * *', async () => {
    logger.info('⏰ Cron: Running due reminder job');
    try {
      const settingResult = await query(
        "SELECT value FROM settings WHERE key='due_reminder_days'"
      );
      const reminderDays = parseInt(settingResult.rows[0]?.value || 3);

      const customers = await query(`
        SELECT c.*, i.total as invoice_total, i.due_date, i.invoice_number
        FROM customers c
        JOIN invoices i ON c.id = i.customer_id
        WHERE i.status = 'pending'
          AND c.sms_enabled = true
          AND c.status = 'active'
          AND i.due_date = CURRENT_DATE + INTERVAL '${reminderDays} days'
      `);

      logger.info(`Sending reminders to ${customers.rows.length} customers`);
      for (const customer of customers.rows) {
        await sendSMS({
          phone: customer.phone,
          type: 'due_reminder',
          customer,
          variables: {
            amount: customer.invoice_total,
            due_date: new Date(customer.due_date).toLocaleDateString('en-BD')
          }
        });
      }
      logger.info(`✅ Due reminders sent: ${customers.rows.length}`);
    } catch (err) {
      logger.error('Due reminder cron failed:', err);
    }
  });

  // Daily 10:00 AM - Auto suspend overdue customers
  cron.schedule('0 10 * * *', async () => {
    logger.info('⏰ Cron: Running auto-suspend job');
    try {
      const settingResult = await query(
        "SELECT value FROM settings WHERE key='auto_suspend_overdue_days'"
      );
      const overdueDays = parseInt(settingResult.rows[0]?.value || 7);

      const overdueCustomers = await query(`
        SELECT DISTINCT c.*,
               SUM(i.total) as total_due
        FROM customers c
        JOIN invoices i ON c.id = i.customer_id
        WHERE i.status = 'pending'
          AND i.due_date < CURRENT_DATE - INTERVAL '${overdueDays} days'
          AND c.status = 'active'
          AND c.sms_enabled = true
        GROUP BY c.id
      `);

      for (const customer of overdueCustomers.rows) {
        await query(
          "UPDATE customers SET status='suspended', updated_at=NOW() WHERE id=$1",
          [customer.id]
        );
        await sendSMS({
          phone: customer.phone,
          type: 'suspension',
          customer,
          variables: { amount: customer.total_due }
        });
        await query(
          `INSERT INTO activity_log (entity_type,entity_id,action,details)
           VALUES ('customer',$1,'auto_suspended',$2)`,
          [customer.id, JSON.stringify({ reason: 'overdue', total_due: customer.total_due })]
        );
      }
      logger.info(`✅ Auto-suspended ${overdueCustomers.rows.length} customers`);
    } catch (err) {
      logger.error('Auto-suspend cron failed:', err);
    }
  });

  // Daily 8:00 AM - Expiry warning (3 days before expiry)
  cron.schedule('0 8 * * *', async () => {
    logger.info('⏰ Cron: Running expiry warning job');
    try {
      const customers = await query(`
        SELECT * FROM customers
        WHERE expires_at = CURRENT_DATE + INTERVAL '3 days'
          AND sms_enabled = true
          AND status = 'active'
      `);

      for (const customer of customers.rows) {
        await sendSMS({
          phone: customer.phone,
          type: 'expiry_warning',
          customer,
          variables: {
            date: new Date(customer.expires_at).toLocaleDateString('en-BD')
          }
        });
      }
      logger.info(`✅ Expiry warnings sent: ${customers.rows.length}`);
    } catch (err) {
      logger.error('Expiry warning cron failed:', err);
    }
  });

  // Daily midnight - Auto mark expired customers
  cron.schedule('0 0 * * *', async () => {
    try {
      await query(`
        UPDATE customers SET status='expired', updated_at=NOW()
        WHERE expires_at < CURRENT_DATE
          AND status = 'active'
          AND auto_renew = false
      `);

      // Auto-generate invoices for auto-renew customers
      const autoRenewCustomers = await query(`
        SELECT c.*, p.price, p.name as package_name, p.billing_cycle
        FROM customers c
        JOIN packages p ON c.package_id = p.id
        WHERE c.expires_at = CURRENT_DATE
          AND c.auto_renew = true
          AND c.status = 'active'
      `);

      const { generateInvoiceNumber } = require('../utils/helpers');

      for (const customer of autoRenewCustomers.rows) {
        const invoiceNumber = await generateInvoiceNumber();
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 7); // 7 day grace period

        await query(
          `INSERT INTO invoices (invoice_number,customer_id,package_id,amount,total,due_date,billing_period_start,billing_period_end)
           VALUES ($1,$2,$3,$4,$4,$5,$6,$7)`,
          [invoiceNumber, customer.id, customer.package_id, customer.price,
           dueDate.toISOString().split('T')[0],
           new Date().toISOString().split('T')[0],
           new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]]
        );
      }
      logger.info(`✅ Auto-renewal invoices created: ${autoRenewCustomers.rows.length}`);
    } catch (err) {
      logger.error('Auto-renewal cron failed:', err);
    }
  });

  // Every hour - Process pending SMS queue
  cron.schedule('0 * * * *', async () => {
    try {
      const pending = await query(`
        SELECT * FROM sms_log
        WHERE status='pending'
          AND scheduled_at <= NOW()
        LIMIT 50
      `);
      if (pending.rows.length > 0) {
        logger.info(`Processing ${pending.rows.length} pending SMS`);
      }
    } catch (err) {
      logger.error('SMS queue cron failed:', err);
    }
  });

  logger.info('✅ All cron jobs registered');
};

module.exports = { startCronJobs };
