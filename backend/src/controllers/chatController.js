const { query } = require('../../config/database');
const { chat } = require('../services/aiService');
const logger = require('../utils/logger');

const sendMessage = async (req, res) => {
  try {
    const { message, session_id, language = 'en' } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: 'Message required' });

    // Get or create session
    let session;
    if (session_id) {
      const result = await query('SELECT * FROM chat_sessions WHERE id=$1', [session_id]);
      session = result.rows[0];
    }

    if (!session) {
      const result = await query(
        'INSERT INTO chat_sessions (user_id, language, messages) VALUES ($1,$2,$3) RETURNING *',
        [req.user.id, language, JSON.stringify([])]
      );
      session = result.rows[0];
    }

    const messages = typeof session.messages === 'string'
      ? JSON.parse(session.messages)
      : session.messages;

    // Build context from database
    const context = await buildContext(message, req.user);

    // Add user message
    messages.push({ role: 'user', content: message });

    // Keep last 20 messages for context window
    const recentMessages = messages.slice(-20);

    // Get AI response
    const response = await chat({ messages: recentMessages, context, language });

    // Add assistant response
    messages.push({ role: 'assistant', content: response });

    // Update session
    await query(
      'UPDATE chat_sessions SET messages=$1, language=$2, updated_at=NOW() WHERE id=$3',
      [JSON.stringify(messages.slice(-40)), language, session.id]
    );

    res.json({
      session_id: session.id,
      message: response,
      language
    });
  } catch (err) {
    logger.error('Chat error:', err);
    if (err.message === 'AI service unavailable') {
      return res.status(503).json({ error: 'AI service temporarily unavailable. Please try again.' });
    }
    res.status(500).json({ error: 'Chat failed' });
  }
};

const buildContext = async (message, user) => {
  const context = { user_name: user.name, role: user.role };
  const lowerMsg = message.toLowerCase();

  try {
    // Add relevant context based on message content
    if (lowerMsg.includes('customer') || lowerMsg.includes('গ্রাহক')) {
      const result = await query(`
        SELECT COUNT(*) as total,
               COUNT(*) FILTER (WHERE status='active') as active,
               COUNT(*) FILTER (WHERE status='suspended') as suspended
        FROM customers WHERE status != 'terminated'
      `);
      context.customer_summary = result.rows[0];
    }

    if (lowerMsg.includes('bill') || lowerMsg.includes('payment') || lowerMsg.includes('বিল') || lowerMsg.includes('পেমেন্ট')) {
      const result = await query(`
        SELECT
          COALESCE(SUM(amount),0) as collected_this_month,
          COUNT(*) as transactions_this_month
        FROM payments WHERE paid_at >= date_trunc('month', NOW()) AND status='completed'
      `);
      const overdue = await query(`
        SELECT COUNT(*) as count, COALESCE(SUM(total),0) as amount
        FROM invoices WHERE status='pending' AND due_date < CURRENT_DATE
      `);
      context.billing_summary = { ...result.rows[0], overdue: overdue.rows[0] };
    }

    if (lowerMsg.includes('ticket') || lowerMsg.includes('support') || lowerMsg.includes('টিকিট')) {
      const result = await query(`
        SELECT COUNT(*) as total,
               COUNT(*) FILTER (WHERE status='open') as open,
               COUNT(*) FILTER (WHERE priority='critical') as critical
        FROM tickets WHERE created_at >= NOW() - INTERVAL '30 days'
      `);
      context.ticket_summary = result.rows[0];
    }

    if (lowerMsg.includes('sms') || lowerMsg.includes('message')) {
      const result = await query(`
        SELECT COUNT(*) as total,
               COUNT(*) FILTER (WHERE status='sent') as sent,
               COUNT(*) FILTER (WHERE status='failed') as failed
        FROM sms_log WHERE created_at >= date_trunc('month', NOW())
      `);
      context.sms_summary = result.rows[0];
    }

    // Check for specific customer lookup
    const phoneMatch = message.match(/01[3-9]\d{8}/);
    if (phoneMatch) {
      const result = await query(
        `SELECT c.customer_code, c.name, c.status, c.balance, c.expires_at,
                p.name as package_name, z.name as zone_name
         FROM customers c
         LEFT JOIN packages p ON c.package_id = p.id
         LEFT JOIN zones z ON c.zone_id = z.id
         WHERE c.phone LIKE $1 LIMIT 1`,
        [`%${phoneMatch[0]}%`]
      );
      if (result.rows[0]) {
        context.found_customer = result.rows[0];
      }
    }
  } catch (err) {
    logger.warn('Context building failed:', err.message);
  }

  return context;
};

const getChatHistory = async (req, res) => {
  try {
    const { session_id } = req.params;
    const result = await query(
      'SELECT * FROM chat_sessions WHERE id=$1 AND user_id=$2',
      [session_id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Session not found' });
    const session = result.rows[0];
    res.json({
      session_id: session.id,
      messages: typeof session.messages === 'string' ? JSON.parse(session.messages) : session.messages,
      language: session.language,
      created_at: session.created_at
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
};

const clearSession = async (req, res) => {
  try {
    await query(
      'UPDATE chat_sessions SET messages=$1, updated_at=NOW() WHERE id=$2 AND user_id=$3',
      [JSON.stringify([]), req.params.session_id, req.user.id]
    );
    res.json({ message: 'Session cleared' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to clear session' });
  }
};

module.exports = { sendMessage, getChatHistory, clearSession };
