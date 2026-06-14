const { query } = require('../../config/database');
const { generateCustomerCode, generateInvoiceNumber } = require('../utils/helpers');
const { sendSMS } = require('../services/smsService');
const logger = require('../utils/logger');

const listCustomers = async (req, res) => {
  try {
    const { zone_id, status, search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    let conditions = [];
    let params = [];
    let idx = 1;

    if (zone_id) { conditions.push(`c.zone_id = $${idx++}`); params.push(zone_id); }
    if (status) { conditions.push(`c.status = $${idx++}`); params.push(status); }
    if (search) {
      conditions.push(`(c.name ILIKE $${idx} OR c.phone ILIKE $${idx} OR c.customer_code ILIKE $${idx})`);
      params.push(`%${search}%`); idx++;
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const countResult = await query(
      `SELECT COUNT(*) FROM customers c ${where}`, params
    );
    params.push(parseInt(limit), offset);
    const result = await query(
      `SELECT c.*, z.name as zone_name, p.name as package_name, p.price as package_price,
              p.bandwidth_down, p.bandwidth_up
       FROM customers c
       LEFT JOIN zones z ON c.zone_id = z.id
       LEFT JOIN packages p ON c.package_id = p.id
       ${where}
       ORDER BY c.created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      params
    );
    res.json({
      customers: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    });
  } catch (err) {
    logger.error('List customers error:', err);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
};

const getCustomer = async (req, res) => {
  try {
    const result = await query(
      `SELECT c.*, z.name as zone_name, p.name as package_name,
              p.price as package_price, p.bandwidth_down, p.bandwidth_up, p.bandwidth_unit
       FROM customers c
       LEFT JOIN zones z ON c.zone_id = z.id
       LEFT JOIN packages p ON c.package_id = p.id
       WHERE c.id = $1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Customer not found' });

    // Recent invoices
    const invoices = await query(
      'SELECT * FROM invoices WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 10',
      [req.params.id]
    );
    // Recent payments
    const payments = await query(
      'SELECT * FROM payments WHERE customer_id=$1 ORDER BY paid_at DESC LIMIT 10',
      [req.params.id]
    );
    // Open tickets
    const tickets = await query(
      "SELECT * FROM tickets WHERE customer_id=$1 AND status != 'closed' ORDER BY created_at DESC LIMIT 5",
      [req.params.id]
    );

    res.json({
      ...result.rows[0],
      invoices: invoices.rows,
      payments: payments.rows,
      tickets: tickets.rows,
    });
  } catch (err) {
    logger.error('Get customer error:', err);
    res.status(500).json({ error: 'Failed to fetch customer' });
  }
};

const createCustomer = async (req, res) => {
  try {
    const {
      name, phone, phone_alt, email, address, nid,
      zone_id, package_id, username, password,
      mac_address, ip_address, auto_renew, sms_enabled
    } = req.body;

    if (!name || !phone || !zone_id || !package_id) {
      return res.status(400).json({ error: 'Name, phone, zone, and package are required' });
    }

    const customer_code = await generateCustomerCode();
    const bcrypt = require('bcryptjs');
    const password_hash = password ? await bcrypt.hash(password, 10) : null;

    // Get package to calculate expiry
    const pkg = await query('SELECT * FROM packages WHERE id=$1', [package_id]);
    if (!pkg.rows[0]) return res.status(400).json({ error: 'Invalid package' });

    const expiresAt = new Date();
    if (pkg.rows[0].billing_cycle === 'monthly') expiresAt.setMonth(expiresAt.getMonth() + 1);
    else if (pkg.rows[0].billing_cycle === 'yearly') expiresAt.setFullYear(expiresAt.getFullYear() + 1);

    const result = await query(
      `INSERT INTO customers
        (customer_code,name,phone,phone_alt,email,address,nid,zone_id,package_id,
         username,password_hash,mac_address,ip_address,auto_renew,sms_enabled,expires_at,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING *`,
      [customer_code, name, phone, phone_alt, email, address, nid,
       zone_id, package_id, username, password_hash,
       mac_address, ip_address, auto_renew ?? true, sms_enabled ?? true,
       expiresAt.toISOString().split('T')[0], req.user.id]
    );

    const customer = result.rows[0];

    // Send welcome SMS
    if (customer.sms_enabled) {
      await sendSMS({
        phone: customer.phone,
        type: 'general',
        customer,
        message_key: 'welcome',
      }).catch(err => logger.warn('Welcome SMS failed:', err.message));
    }

    // Auto-create first invoice
    const invoiceNumber = await generateInvoiceNumber();
    await query(
      `INSERT INTO invoices (invoice_number,customer_id,package_id,amount,total,due_date,billing_period_start,billing_period_end,created_by)
       VALUES ($1,$2,$3,$4,$4,$5,$6,$7,$8)`,
      [invoiceNumber, customer.id, package_id, pkg.rows[0].price,
       expiresAt.toISOString().split('T')[0],
       new Date().toISOString().split('T')[0],
       expiresAt.toISOString().split('T')[0],
       req.user.id]
    );

    await query(
      `INSERT INTO activity_log (user_id,entity_type,entity_id,action,details) VALUES ($1,'customer',$2,'created',$3)`,
      [req.user.id, customer.id, JSON.stringify({ name, phone })]
    );

    logger.info(`Customer created: ${customer_code} - ${name}`);
    res.status(201).json(customer);
  } catch (err) {
    logger.error('Create customer error:', err);
    if (err.code === '23505') return res.status(409).json({ error: 'Phone or username already exists' });
    res.status(500).json({ error: 'Failed to create customer' });
  }
};

const updateCustomer = async (req, res) => {
  try {
    const { name, phone, phone_alt, email, address, nid, zone_id, package_id,
            mac_address, ip_address, auto_renew, sms_enabled } = req.body;
    const result = await query(
      `UPDATE customers SET name=$1,phone=$2,phone_alt=$3,email=$4,address=$5,nid=$6,
       zone_id=$7,package_id=$8,mac_address=$9,ip_address=$10,
       auto_renew=$11,sms_enabled=$12,updated_at=NOW()
       WHERE id=$13 RETURNING *`,
      [name, phone, phone_alt, email, address, nid, zone_id, package_id,
       mac_address, ip_address, auto_renew, sms_enabled, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Customer not found' });
    res.json(result.rows[0]);
  } catch (err) {
    logger.error('Update customer error:', err);
    res.status(500).json({ error: 'Failed to update customer' });
  }
};

const suspendCustomer = async (req, res) => {
  try {
    const { reason } = req.body;
    const result = await query(
      "UPDATE customers SET status='suspended',updated_at=NOW() WHERE id=$1 RETURNING *",
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Customer not found' });
    const customer = result.rows[0];

    // Get outstanding balance
    const inv = await query(
      "SELECT SUM(total-COALESCE(paid_amount,0)) as due FROM invoices WHERE customer_id=$1 AND status='pending'",
      [customer.id]
    );

    if (customer.sms_enabled) {
      await sendSMS({
        phone: customer.phone,
        type: 'suspension',
        customer,
        variables: { amount: inv.rows[0]?.due || 0 }
      }).catch(() => {});
    }

    await query(
      `INSERT INTO activity_log (user_id,entity_type,entity_id,action,details) VALUES ($1,'customer',$2,'suspended',$3)`,
      [req.user.id, customer.id, JSON.stringify({ reason })]
    );

    res.json({ message: 'Customer suspended', customer: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to suspend customer' });
  }
};

const activateCustomer = async (req, res) => {
  try {
    const result = await query(
      "UPDATE customers SET status='active',updated_at=NOW() WHERE id=$1 RETURNING *",
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Customer not found' });
    await query(
      `INSERT INTO activity_log (user_id,entity_type,entity_id,action,details) VALUES ($1,'customer',$2,'activated',$3)`,
      [req.user.id, req.params.id, JSON.stringify({})]
    );
    res.json({ message: 'Customer activated', customer: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to activate customer' });
  }
};

const deleteCustomer = async (req, res) => {
  try {
    await query(
      "UPDATE customers SET status='terminated',updated_at=NOW() WHERE id=$1",
      [req.params.id]
    );
    res.json({ message: 'Customer terminated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete customer' });
  }
};

const getCustomerStats = async (req, res) => {
  try {
    const result = await query(`
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status='active') as active,
        COUNT(*) FILTER (WHERE status='suspended') as suspended,
        COUNT(*) FILTER (WHERE status='expired') as expired,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') as new_this_month
      FROM customers WHERE status != 'terminated'
    `);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
};

module.exports = {
  listCustomers, getCustomer, createCustomer, updateCustomer,
  suspendCustomer, activateCustomer, deleteCustomer, getCustomerStats
};
