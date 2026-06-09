/**
 * ============================================
 * Invoice Routes – Finance Module
 * ============================================
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { createAuditLog } = require('../middleware/auditLogger');
const { draftEmail } = require('../services/aiService');
const logger = require('../utils/logger');

router.use(authenticateToken);

/**
 * GET /api/invoices
 */
router.get('/', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const where = {};
    if (status) where.status = status;

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({ where, skip: (parseInt(page) - 1) * parseInt(limit), take: parseInt(limit), orderBy: { dueDate: 'asc' } }),
      prisma.invoice.count({ where })
    ]);

    res.json({ invoices, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch invoices.' });
  }
});

/**
 * GET /api/invoices/overdue
 * List overdue invoices
 */
router.get('/overdue', async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      where: { status: 'OVERDUE' },
      orderBy: { dueDate: 'asc' }
    });
    // Also check for SENT invoices that are past due
    const sentPastDue = await prisma.invoice.findMany({
      where: { status: 'SENT', dueDate: { lt: new Date() } }
    });
    // Auto-update status to OVERDUE
    for (const inv of sentPastDue) {
      await prisma.invoice.update({ where: { id: inv.id }, data: { status: 'OVERDUE' } });
      inv.status = 'OVERDUE';
    }
    res.json({ invoices: [...invoices, ...sentPastDue], total: invoices.length + sentPastDue.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch overdue invoices.' });
  }
});

/**
 * POST /api/invoices
 */
router.post('/', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const { invoiceNumber, clientName, clientEmail, amount, dueDate, notes } = req.body;
    if (!invoiceNumber || !clientName || !amount) {
      return res.status(400).json({ error: 'Invoice number, client name, and amount are required.' });
    }

    const invoice = await prisma.invoice.create({
      data: { invoiceNumber, clientName, clientEmail: clientEmail || '', amount: parseFloat(amount), dueDate: new Date(dueDate), notes, status: 'SENT' }
    });

    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'INVOICE_CREATED', module: 'FINANCE', details: { invoiceId: invoice.id, invoiceNumber, amount }, ipAddress: req.ip });
    res.status(201).json({ invoice });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create invoice.' });
  }
});

/**
 * PUT /api/invoices/:id
 */
router.put('/:id', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const data = { ...req.body };
    if (data.dueDate) data.dueDate = new Date(data.dueDate);
    if (data.amount) data.amount = parseFloat(data.amount);
    const invoice = await prisma.invoice.update({ where: { id: req.params.id }, data });
    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'INVOICE_UPDATED', module: 'FINANCE', details: { invoiceId: invoice.id }, ipAddress: req.ip });
    res.json({ invoice });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update invoice.' });
  }
});

/**
 * POST /api/invoices/:id/followup
 * Generate payment follow-up email
 */
router.post('/:id/followup', async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({ where: { id: req.params.id } });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found.' });

    const emailContent = draftEmail({
      type: 'PAYMENT_REMINDER',
      data: { clientName: invoice.clientName, invoiceNumber: invoice.invoiceNumber, amount: invoice.amount, dueDate: invoice.dueDate, reminderCount: invoice.reminderCount }
    });

    const draft = await prisma.emailDraft.create({
      data: { toAddress: invoice.clientEmail, subject: emailContent.subject, body: emailContent.body, module: 'FINANCE', relatedId: invoice.id, createdByUserId: req.user.id }
    });

    // Increment reminder count
    await prisma.invoice.update({ where: { id: invoice.id }, data: { reminderCount: { increment: 1 }, lastReminderDate: new Date() } });

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role, action: 'INVOICE_FOLLOWUP_DRAFTED', module: 'FINANCE',
      details: { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, reminderCount: invoice.reminderCount + 1 },
      aiGenerated: true, explainability: `Payment follow-up email drafted for ${invoice.clientName}, invoice ${invoice.invoiceNumber}, amount ₹${invoice.amount.toLocaleString('en-IN')}`,
      ipAddress: req.ip
    });

    res.json({ draft, emailContent });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate follow-up.' });
  }
});

module.exports = router;
