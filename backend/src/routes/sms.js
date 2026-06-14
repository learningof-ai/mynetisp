const router = require('express').Router();
const { auth, requireManager } = require('../middleware/auth');
const { query } = require('../../config/database');
const { sendCustomSMS, sendBulkSMS } = require('../services/smsService');

router.get('/log', auth, async (req, res) => {
  try {
    const { page=1, limit=20, status, type } = req.query;
    let conditions=[], params=[], idx=1;
    if (status) { conditions.push(`s.status=$${idx++}`); params.push(status); }
    if (type) { conditions.push(`s.type=$${idx++}`); params.push(type); }
    const where = conditions.length ? 'WHERE '+conditions.join(' AND ') : '';
    const offset = (page-1)*limit;
    params.push(parseInt(limit), offset);
    const result = await query(
      `SELECT s.*, c.name as customer_name FROM sms_log s LEFT JOIN customers c ON s.customer_id=c.id ${where} ORDER BY s.created_at DESC LIMIT $${idx++} OFFSET $${idx++}`, params
    );
    const count = await query(`SELECT COUNT(*) FROM sms_log s ${where}`, params.slice(0,-2));
    res.json({ sms: result.rows, total: parseInt(count.rows[0].count) });
  } catch(e) { res.status(500).json({ error: 'Failed' }); }
});

router.get('/templates', auth, async (req, res) => {
  const r = await query('SELECT * FROM sms_templates ORDER BY name');
  res.json(r.rows);
});

router.put('/templates/:id', auth, requireManager, async (req, res) => {
  const { message_en, message_bn, is_active } = req.body;
  const r = await query('UPDATE sms_templates SET message_en=$1,message_bn=$2,is_active=$3 WHERE id=$4 RETURNING *', [message_en,message_bn,is_active,req.params.id]);
  res.json(r.rows[0]);
});

router.post('/send-custom', auth, requireManager, async (req, res) => {
  const { phones, message, customer_id } = req.body;
  if (!phones?.length||!message) return res.status(400).json({ error: 'Phones and message required' });
  const results = await sendCustomSMS({ phones, message, customer_id });
  res.json({ results });
});

router.post('/send-bulk-due', auth, requireManager, async (req, res) => {
  try {
    const customers = await query(`
      SELECT DISTINCT c.*, i.total as amount, i.due_date
      FROM customers c JOIN invoices i ON c.id=i.customer_id
      WHERE i.status='pending' AND c.sms_enabled=true AND c.status='active'
      AND i.due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'
    `);
    const recipients = customers.rows.map(c => ({
      phone: c.phone, type: 'due_reminder', customer: c,
      variables: { amount: c.amount, due_date: new Date(c.due_date).toLocaleDateString('en-BD') }
    }));
    const results = await sendBulkSMS(recipients);
    res.json({ sent: results.filter(r=>r.success).length, failed: results.filter(r=>!r.success).length, results });
  } catch(e) { res.status(500).json({ error: 'Bulk SMS failed' }); }
});
module.exports = router;
