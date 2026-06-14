const router = require('express').Router();
const { auth, requireAdmin } = require('../middleware/auth');
const { query } = require('../../config/database');
router.get('/', auth, async (req, res) => {
  const result = await query('SELECT * FROM packages WHERE is_active=true ORDER BY price');
  res.json(result.rows);
});
router.post('/', auth, requireAdmin, async (req, res) => {
  const { name, description, bandwidth_down, bandwidth_up, bandwidth_unit, price, billing_cycle, grace_days } = req.body;
  if (!name||!bandwidth_down||!price) return res.status(400).json({ error: 'Name, bandwidth, price required' });
  const result = await query(
    'INSERT INTO packages (name,description,bandwidth_down,bandwidth_up,bandwidth_unit,price,billing_cycle,grace_days) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
    [name,description,bandwidth_down,bandwidth_up||bandwidth_down,bandwidth_unit||'Mbps',price,billing_cycle||'monthly',grace_days||3]
  );
  res.status(201).json(result.rows[0]);
});
router.put('/:id', auth, requireAdmin, async (req, res) => {
  const { name, description, bandwidth_down, bandwidth_up, bandwidth_unit, price, billing_cycle, grace_days, is_active } = req.body;
  const result = await query(
    'UPDATE packages SET name=$1,description=$2,bandwidth_down=$3,bandwidth_up=$4,bandwidth_unit=$5,price=$6,billing_cycle=$7,grace_days=$8,is_active=$9 WHERE id=$10 RETURNING *',
    [name,description,bandwidth_down,bandwidth_up,bandwidth_unit,price,billing_cycle,grace_days,is_active,req.params.id]
  );
  res.json(result.rows[0]);
});
module.exports = router;
