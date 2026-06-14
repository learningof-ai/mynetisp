const router = require('express').Router();
const { auth } = require('../middleware/auth');
const c = require('../controllers/billingController');
router.get('/', auth, c.listPayments);
router.get('/stats', auth, c.getPaymentStats);
router.post('/', auth, c.recordPayment);
module.exports = router;
