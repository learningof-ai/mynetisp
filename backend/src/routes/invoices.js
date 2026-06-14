const router = require('express').Router();
const { auth } = require('../middleware/auth');
const c = require('../controllers/billingController');
router.get('/', auth, c.listInvoices);
router.get('/:id', auth, c.getInvoice);
router.post('/', auth, c.createInvoice);
module.exports = router;
