const router = require('express').Router();
const { auth, requireAdmin } = require('../middleware/auth');
const { query } = require('../../config/database');
router.get('/', auth, async (req, res) => {
  const result = await query('SELECT * FROM settings ORDER BY key');
  const settings = {};
  result.rows.forEach(r => { settings[r.key] = r.value; });
  res.json(settings);
});
router.put('/', auth, requireAdmin, async (req, res) => {
  for (const [key, value] of Object.entries(req.body)) {
    await query('UPDATE settings SET value=$1,updated_at=NOW() WHERE key=$2', [String(value), key]);
  }
  res.json({ message: 'Settings updated' });
});
module.exports = router;
