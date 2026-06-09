/**
 * ============================================
 * UniFlow Backend – Express Server Entry Point
 * ============================================
 * Main server file that wires up all middleware, routes, and error handling.
 * Runs on PORT (default 4000).
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Core Middleware ────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiter – 200 requests per 15 min per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── API Routes ─────────────────────────────────────────
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/leads',     require('./routes/leads'));
app.use('/api/resumes',   require('./routes/resumes'));
app.use('/api/projects',  require('./routes/projects'));
app.use('/api/invoices',  require('./routes/invoices'));
app.use('/api/agent',     require('./routes/agent'));
app.use('/api/audit',     require('./routes/audit'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/email',     require('./routes/email'));

// ─── Health Check ───────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' });
});

// ─── 404 Handler ────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// ─── Global Error Handler ───────────────────────────────
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', { error: err.message, stack: err.stack, path: req.path });
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message
  });
});

// ─── Start Server ───────────────────────────────────────
app.listen(PORT, () => {
  logger.info(`🚀 UniFlow Backend running on http://localhost:${PORT}`);
  logger.info(`📋 Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`🤖 AI Mode: ${process.env.OPUS_API_KEY ? 'LIVE (Opus)' : 'MOCK (Demo)'}`);
});

module.exports = app;
