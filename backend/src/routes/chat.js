const router = require('express').Router();
const { auth } = require('../middleware/auth');
const c = require('../controllers/chatController');
router.post('/message', auth, c.sendMessage);
router.get('/session/:session_id', auth, c.getChatHistory);
router.delete('/session/:session_id', auth, c.clearSession);
module.exports = router;
