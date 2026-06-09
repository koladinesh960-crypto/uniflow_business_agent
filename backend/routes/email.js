/**
 * ============================================
 * Email Routes – Draft Management & Sending
 * ============================================
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');
const { createAuditLog } = require('../middleware/auditLogger');
const { sendEmail } = require('../services/emailService');

router.use(authenticateToken);

/**
 * GET /api/email/drafts
 */
router.get('/drafts', async (req, res) => {
  try {
    const { module, status } = req.query;
    const where = {};
    if (module) where.module = module;
    if (status) where.status = status;

    const drafts = await prisma.emailDraft.findMany({
      where, orderBy: { createdAt: 'desc' },
      include: { createdBy: { select: { name: true } } }
    });
    res.json({ drafts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch drafts.' });
  }
});

/**
 * GET /api/email/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const draft = await prisma.emailDraft.findUnique({ where: { id: req.params.id } });
    if (!draft) return res.status(404).json({ error: 'Draft not found.' });
    res.json({ draft });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch draft.' });
  }
});

/**
 * PUT /api/email/:id
 * Edit a draft before sending
 */
router.put('/:id', async (req, res) => {
  try {
    const { toAddress, ccAddress, subject, body } = req.body;
    const draft = await prisma.emailDraft.update({
      where: { id: req.params.id },
      data: { ...(toAddress && { toAddress }), ...(ccAddress && { ccAddress }), ...(subject && { subject }), ...(body && { body }) }
    });
    res.json({ draft });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update draft.' });
  }
});

/**
 * POST /api/email/:id/send
 * Send a draft email
 */
router.post('/:id/send', async (req, res) => {
  try {
    const draft = await prisma.emailDraft.findUnique({ where: { id: req.params.id } });
    if (!draft) return res.status(404).json({ error: 'Draft not found.' });

    const result = await sendEmail({ to: draft.toAddress, cc: draft.ccAddress, subject: draft.subject, body: draft.body });

    await prisma.emailDraft.update({ where: { id: draft.id }, data: { status: result.success ? 'SENT' : 'FAILED', sentAt: result.success ? new Date() : null } });

    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'EMAIL_SENT', module: draft.module || 'SYSTEM', details: { draftId: draft.id, to: draft.toAddress, success: result.success, previewUrl: result.previewUrl }, ipAddress: req.ip });

    res.json({ success: result.success, messageId: result.messageId, previewUrl: result.previewUrl });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send email.' });
  }
});

/**
 * POST /api/email/:id/schedule
 * Schedule a draft for later sending
 */
router.post('/:id/schedule', async (req, res) => {
  try {
    const { scheduledAt } = req.body;
    if (!scheduledAt) return res.status(400).json({ error: 'scheduledAt is required.' });

    const draft = await prisma.emailDraft.update({
      where: { id: req.params.id },
      data: { status: 'SCHEDULED', scheduledAt: new Date(scheduledAt) }
    });

    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'EMAIL_SCHEDULED', module: draft.module || 'SYSTEM', details: { draftId: draft.id, scheduledAt }, ipAddress: req.ip });

    res.json({ draft });
  } catch (err) {
    res.status(500).json({ error: 'Failed to schedule email.' });
  }
});

module.exports = router;
