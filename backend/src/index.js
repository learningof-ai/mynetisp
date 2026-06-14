require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createClient } = require('redis');
const http = require('http');
const WebSocket = require('ws');

const logger = require('./utils/logger');
const { pool } = require('../config/database');

// Routes
const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');
const zoneRoutes = require('./routes/zones');
const packageRoutes = require('./routes/packages');
const invoiceRoutes = require('./routes/invoices');
const paymentRoutes = require('./routes/payments');
const ticketRoutes = require('./routes/tickets');
const smsRoutes = require('./routes/sms');
const dashboardRoutes = require('./routes/dashboard');
const chatRoutes = require('./routes/chat');
const settingsRoutes = require('./routes/settings');
const reportRoutes = require('./routes/reports');
const bkashRoutes = require('./routes/bkash');

// Cron jobs
const { startCronJobs } = require('./services/cronService');

const app = express();
const server = http.createServer(app);

// WebSocket for real-time notifications
const wss = new WebSocket.Server({ server, path: '/ws' });
const clients = new Map();

wss.on('connection', (ws, req) => {
  const token = new URL(req.url, 'http://localhost').searchParams.get('token');
  if (token) {
    clients.set(token, ws);
    ws.on('close', () => clients.delete(token));
  }
});

global.broadcastToUser = (userId, data) => {
  clients.forEach((ws, token) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  });
};

// Security
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// Rate limiting
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts, try again in 15 minutes' }
}));

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  skip: (req) => req.path === '/health'
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// Health check
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' });
  } catch (err) {
    res.status(503).json({ status: 'error', message: 'Database unavailable' });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/sms', smsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/bkash', bkashRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, async () => {
  logger.info(`🚀 ISP Billing Server running on port ${PORT}`);
  logger.info(`📊 Environment: ${process.env.NODE_ENV}`);
  try {
    await pool.query('SELECT 1');
    logger.info('✅ PostgreSQL connected');
  } catch (err) {
    logger.error('❌ PostgreSQL connection failed:', err.message);
  }
  startCronJobs();
  logger.info('⏰ Cron jobs started');
});

module.exports = { app, server };
