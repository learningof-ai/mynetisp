const { query } = require('../../config/database');
const { classifyTicket, generateTicketReply } = require('../services/aiService');
const { generateTicketNumber } = require('../utils/helpers');
const logger = require('../utils/logger');

const listTickets = async (req, res) => {
  try {
    const { status, priority, category, assigned_to, page = 1, limit = 20 } = req.query;
    let conditions = [];
    let params = [];
    let idx = 1;

    if (status) { conditions.push(`t.status = $${idx++}`); params.push(status); }
    if (priority) { conditions.push(`t.priority = $${idx++}`); params.push(priority); }
    if (category) { conditions.push(`t.category = $${idx++}`); params.push(category); }
    if (assigned_to) { conditions.push(`t.assigned_to = $${idx++}`); params.push(assigned_to); }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const offset = (page - 1) * limit;
    const countResult = await query(`SELECT COUNT(*) FROM tickets t ${where}`, params);
    params.push(parseInt(limit), offset);

    const result = await query(
      `SELECT t.*, c.name as customer_name, c.phone as customer_phone,
              c.customer_code, u.name as assigned_to_name
       FROM tickets t
       LEFT JOIN customers c ON t.customer_id = c.id
       LEFT JOIN users u ON t.assigned_to = u.id
       ${where}
       ORDER BY
         CASE t.priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
         t.created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      params
    );

    res.json({
      tickets: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    });
  } catch (err) {
    logger.error('List tickets error:', err);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
};

const getTicket = async (req, res) => {
  try {
    const result = await query(
      `SELECT t.*, c.name as customer_name, c.phone as customer_phone,
              c.customer_code, u.name as assigned_to_name
       FROM tickets t
       LEFT JOIN customers c ON t.customer_id = c.id
       LEFT JOIN users u ON t.assigned_to = u.id
       WHERE t.id = $1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Ticket not found' });

    const replies = await query(
      `SELECT r.*, u.name as author_name
       FROM ticket_replies r
       LEFT JOIN users u ON r.author_id = u.id
       WHERE r.ticket_id = $1 ORDER BY r.created_at ASC`,
      [req.params.id]
    );

    res.json({ ...result.rows[0], replies: replies.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch ticket' });
  }
};

const createTicket = async (req, res) => {
  try {
    const { customer_id, subject, description, category, priority } = req.body;
    if (!subject || !description) {
      return res.status(400).json({ error: 'Subject and description required' });
    }

    const ticket_number = await generateTicketNumber();

    // AI classification
    let aiCategory = category;
    let aiPriority = priority;
    let aiSuggestedReply = null;
    let aiConfidence = null;

    try {
      const classification = await classifyTicket(subject, description);
      aiCategory = classification.category || category || 'general';
      aiPriority = classification.priority || priority || 'medium';
      aiConfidence = classification.confidence;
      aiSuggestedReply = await generateTicketReply(subject, description, aiCategory);
    } catch (aiErr) {
      logger.warn('AI classification failed:', aiErr.message);
    }

    const result = await query(
      `INSERT INTO tickets
        (ticket_number,customer_id,subject,description,category,priority,
         ai_classified,ai_suggested_reply,ai_confidence)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [ticket_number, customer_id, subject, description,
       aiCategory, aiPriority,
       aiSuggestedReply !== null, aiSuggestedReply, aiConfidence]
    );

    const ticket = result.rows[0];

    // Auto-reply for low priority tickets
    const settings = await query(
      "SELECT value FROM settings WHERE key='ai_auto_reply_tickets'",
    );
    const autoReply = settings.rows[0]?.value === 'true';

    if (autoReply && aiPriority === 'low' && aiSuggestedReply) {
      await query(
        `INSERT INTO ticket_replies (ticket_id,author_type,message)
         VALUES ($1,'ai',$2)`,
        [ticket.id, aiSuggestedReply]
      );
      await query(
        "UPDATE tickets SET status='in_progress', updated_at=NOW() WHERE id=$1",
        [ticket.id]
      );
    }

    res.status(201).json(ticket);
  } catch (err) {
    logger.error('Create ticket error:', err);
    res.status(500).json({ error: 'Failed to create ticket' });
  }
};

const replyToTicket = async (req, res) => {
  try {
    const { message, is_internal } = req.body;
    if (!message) return res.status(400).json({ error: 'Message required' });

    await query(
      `INSERT INTO ticket_replies (ticket_id,author_id,author_type,message,is_internal)
       VALUES ($1,$2,'staff',$3,$4)`,
      [req.params.id, req.user.id, message, is_internal || false]
    );

    await query(
      "UPDATE tickets SET status='in_progress', updated_at=NOW() WHERE id=$1",
      [req.params.id]
    );

    res.json({ message: 'Reply added' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add reply' });
  }
};

const closeTicket = async (req, res) => {
  try {
    const result = await query(
      "UPDATE tickets SET status='resolved', resolved_at=NOW(), updated_at=NOW() WHERE id=$1 RETURNING *",
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Ticket not found' });
    res.json({ message: 'Ticket resolved', ticket: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to close ticket' });
  }
};

const updateTicket = async (req, res) => {
  try {
    const { status, priority, assigned_to } = req.body;
    const result = await query(
      `UPDATE tickets SET
         status = COALESCE($1, status),
         priority = COALESCE($2, priority),
         assigned_to = COALESCE($3, assigned_to),
         updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [status, priority, assigned_to, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Ticket not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update ticket' });
  }
};

const getTicketStats = async (req, res) => {
  try {
    const result = await query(`
      SELECT
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status='open') as open,
        COUNT(*) FILTER (WHERE status='in_progress') as in_progress,
        COUNT(*) FILTER (WHERE status='resolved') as resolved,
        COUNT(*) FILTER (WHERE priority='critical') as critical,
        COUNT(*) FILTER (WHERE ai_classified=true) as ai_handled,
        COUNT(*) FILTER (WHERE created_at >= date_trunc('month', NOW())) as this_month
      FROM tickets
    `);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch ticket stats' });
  }
};

const getAISuggestion = async (req, res) => {
  try {
    const ticket = await query('SELECT * FROM tickets WHERE id=$1', [req.params.id]);
    if (!ticket.rows[0]) return res.status(404).json({ error: 'Ticket not found' });
    const t = ticket.rows[0];
    const suggestion = await generateTicketReply(t.subject, t.description, t.category);
    res.json({ suggestion });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate AI suggestion' });
  }
};

module.exports = {
  listTickets, getTicket, createTicket, replyToTicket,
  closeTicket, updateTicket, getTicketStats, getAISuggestion
};
