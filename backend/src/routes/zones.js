const router = require('express').Router();
const { auth, requireAdmin } = require('../middleware/auth');
const { query } = require('../../config/database');
router.get('/', auth, async (req, res) => {
  try {
    const result = await query(`
      SELECT z.*, COUNT(c.id) as total_customers,
             COUNT(c.id) FILTER (WHERE c.status='active') as active_customers
      FROM zones z LEFT JOIN customers c ON c.zone_id = z.id
      WHERE z.is_active=true GROUP BY z.id ORDER BY z.name
    `);
    res.json(result.rows);
  } catch(e) { res.status(500).json({ error: 'Failed' }); }
});
router.post('/', auth, requireAdmin, async (req, res) => {
  try {
    const { name, description, nas_ip, nas_port, nas_secret, mikrotik_ip, mikrotik_user, mikrotik_pass } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const result = await query(
      'INSERT INTO zones (name,description,nas_ip,nas_port,nas_secret,mikrotik_ip,mikrotik_user,mikrotik_pass) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
      [name, description, nas_ip, nas_port||1812, nas_secret, mikrotik_ip, mikrotik_user, mikrotik_pass]
    );
    res.status(201).json(result.rows[0]);
  } catch(e) { res.status(500).json({ error: 'Failed' }); }
});
router.put('/:id', auth, requireAdmin, async (req, res) => {
  try {
    const { name, description, nas_ip, nas_port, nas_secret, mikrotik_ip, mikrotik_user, mikrotik_pass, is_active } = req.body;
    const result = await query(
      'UPDATE zones SET name=$1,description=$2,nas_ip=$3,nas_port=$4,nas_secret=$5,mikrotik_ip=$6,mikrotik_user=$7,mikrotik_pass=$8,is_active=$9,updated_at=NOW() WHERE id=$10 RETURNING *',
      [name,description,nas_ip,nas_port,nas_secret,mikrotik_ip,mikrotik_user,mikrotik_pass,is_active,req.params.id]
    );
    res.json(result.rows[0]);
  } catch(e) { res.status(500).json({ error: 'Failed' }); }
});
router.delete('/:id', auth, requireAdmin, async (req, res) => {
  await query('UPDATE zones SET is_active=false WHERE id=$1', [req.params.id]);
  res.json({ message: 'Zone deactivated' });
});
module.exports = router;
