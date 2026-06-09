/**
 * ============================================
 * Audit Log Routes
 * ============================================
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

router.use(authenticateToken);

/**
 * GET /api/audit/logs
 */
router.get('/logs', authorize('ADMIN'), async (req, res) => {
  try {
    const { module, userId, aiGenerated, dateFrom, dateTo, page = 1, limit = 50 } = req.query;
    const where = {};
    if (module) where.module = module;
    if (userId) where.userId = userId;
    if (aiGenerated !== undefined) where.aiGenerated = aiGenerated === 'true';
    if (dateFrom || dateTo) {
      where.timestamp = {};
      if (dateFrom) where.timestamp.gte = new Date(dateFrom);
      if (dateTo) where.timestamp.lte = new Date(dateTo);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where, skip: (parseInt(page) - 1) * parseInt(limit), take: parseInt(limit),
        orderBy: { timestamp: 'desc' },
        include: { user: { select: { name: true, email: true } } }
      }),
      prisma.auditLog.count({ where })
    ]);

    res.json({ logs, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit logs.' });
  }
});

/**
 * GET /api/audit/logs/export
 */
router.get('/logs/export', authorize('ADMIN'), async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({ orderBy: { timestamp: 'desc' }, take: 1000, include: { user: { select: { name: true, email: true } } } });
    res.json({ logs, exportedAt: new Date().toISOString(), total: logs.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to export audit logs.' });
  }
});

module.exports = router;
