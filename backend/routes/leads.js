/**
 * ============================================
 * Lead Routes – CRM Module
 * ============================================
 * CRUD operations for leads with AI-powered scoring and email drafting.
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { createAuditLog } = require('../middleware/auditLogger');
const { encryptField, decryptField } = require('../middleware/encryption');
const { scoreLeadMultiParam } = require('../services/leadScorer');
const { draftEmail } = require('../services/aiService');
const logger = require('../utils/logger');

// All routes require authentication
router.use(authenticateToken);

/**
 * GET /api/leads
 * List leads with filters and pagination
 */
router.get('/', async (req, res) => {
  try {
    const { status, minScore, dateFrom, dateTo, assignedTo, page = 1, limit = 20, search } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (status) where.status = status;
    if (minScore) where.score = { gte: parseInt(minScore) };
    if (assignedTo) where.assignedToId = assignedTo;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { company: { contains: search } },
        { email: { contains: search } }
      ];
    }
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        skip,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        include: { assignedTo: { select: { id: true, name: true, email: true } } }
      }),
      prisma.lead.count({ where })
    ]);

    // Decrypt phone numbers
    const decryptedLeads = leads.map(l => ({ ...l, phone: decryptField(l.phone) }));

    res.json({ leads: decryptedLeads, total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    logger.error('Failed to fetch leads', { error: err.message });
    res.status(500).json({ error: 'Failed to fetch leads.' });
  }
});

/**
 * GET /api/leads/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const lead = await prisma.lead.findUnique({
      where: { id: req.params.id },
      include: { assignedTo: { select: { id: true, name: true, email: true } } }
    });
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    lead.phone = decryptField(lead.phone);
    res.json({ lead });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch lead.' });
  }
});

/**
 * POST /api/leads
 * Create a new lead with automatic AI scoring
 */
router.post('/', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const { name, company, email, phone, source, budget, timeline, engagement, notes, assignedToId } = req.body;

    if (!name || !company || !email) {
      return res.status(400).json({ error: 'Name, company, and email are required.' });
    }

    // Score the lead
    const scoring = scoreLeadMultiParam({ name, source: source || 'OTHER', engagement: engagement || 1, budget: budget || 0, timeline });

    const lead = await prisma.lead.create({
      data: {
        name,
        company,
        email,
        phone: encryptField(phone || ''),
        source: source || 'OTHER',
        budget: budget || 0,
        timeline: timeline || null,
        engagement: engagement || 1,
        notes: notes || null,
        assignedToId: assignedToId || null,
        score: scoring.totalScore
      }
    });

    await createAuditLog({
      userId: req.user.id,
      userRole: req.user.role,
      action: 'LEAD_CREATED',
      module: 'CRM',
      details: { leadId: lead.id, name, score: scoring.totalScore },
      aiGenerated: true,
      explainability: scoring.explanation,
      ipAddress: req.ip
    });

    res.status(201).json({ lead: { ...lead, phone: phone }, scoring });
  } catch (err) {
    logger.error('Failed to create lead', { error: err.message });
    res.status(500).json({ error: 'Failed to create lead.' });
  }
});

/**
 * PUT /api/leads/:id
 */
router.put('/:id', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const data = { ...req.body };
    if (data.phone) data.phone = encryptField(data.phone);

    const lead = await prisma.lead.update({ where: { id: req.params.id }, data });
    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'LEAD_UPDATED', module: 'CRM', details: { leadId: lead.id }, ipAddress: req.ip });

    res.json({ lead });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update lead.' });
  }
});

/**
 * DELETE /api/leads/:id (admin only)
 */
router.delete('/:id', authorize('ADMIN'), async (req, res) => {
  try {
    await prisma.lead.delete({ where: { id: req.params.id } });
    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'LEAD_DELETED', module: 'CRM', details: { leadId: req.params.id }, ipAddress: req.ip });
    res.json({ message: 'Lead deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete lead.' });
  }
});

/**
 * POST /api/leads/:id/score
 * Re-score a lead using AI
 */
router.post('/:id/score', async (req, res) => {
  try {
    const lead = await prisma.lead.findUnique({ where: { id: req.params.id } });
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });

    const scoring = scoreLeadMultiParam(lead);

    await prisma.lead.update({ where: { id: req.params.id }, data: { score: scoring.totalScore } });

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role, action: 'LEAD_SCORED', module: 'CRM',
      details: { leadId: lead.id, oldScore: lead.score, newScore: scoring.totalScore },
      aiGenerated: true, explainability: scoring.explanation, ipAddress: req.ip
    });

    res.json({ scoring });
  } catch (err) {
    res.status(500).json({ error: 'Failed to score lead.' });
  }
});

/**
 * POST /api/leads/:id/followup
 * Generate a follow-up email draft for a lead
 */
router.post('/:id/followup', async (req, res) => {
  try {
    const lead = await prisma.lead.findUnique({ where: { id: req.params.id } });
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });

    const emailContent = draftEmail({
      type: 'FOLLOW_UP',
      data: { leadName: lead.name, company: lead.company, score: lead.score, notes: lead.notes }
    });

    const draft = await prisma.emailDraft.create({
      data: {
        toAddress: lead.email,
        subject: emailContent.subject,
        body: emailContent.body,
        module: 'CRM',
        relatedId: lead.id,
        createdByUserId: req.user.id
      }
    });

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role, action: 'FOLLOWUP_DRAFTED', module: 'CRM',
      details: { leadId: lead.id, draftId: draft.id },
      aiGenerated: true, explainability: `Auto-generated follow-up email for lead ${lead.name} (score: ${lead.score})`,
      ipAddress: req.ip
    });

    res.json({ draft, emailContent });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate follow-up.' });
  }
});

module.exports = router;
