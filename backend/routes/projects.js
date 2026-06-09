/**
 * ============================================
 * Project & Task Routes – PMS Module
 * ============================================
 * CRUD for projects and tasks, health analysis, report generation.
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { createAuditLog } = require('../middleware/auditLogger');
const { analyzeProjectHealth, generateHealthReport } = require('../services/projectAnalyzer');
const { draftEmail } = require('../services/aiService');
const logger = require('../utils/logger');

router.use(authenticateToken);

/**
 * GET /api/projects
 */
router.get('/', async (req, res) => {
  try {
    const { status, health, managerId } = req.query;
    const where = {};
    if (status) where.status = status;
    if (health) where.health = health;
    if (managerId) where.managerId = managerId;

    const projects = await prisma.project.findMany({
      where,
      include: {
        manager: { select: { id: true, name: true, email: true } },
        tasks: { orderBy: { dueDate: 'asc' } }
      },
      orderBy: { updatedAt: 'desc' }
    });

    // Attach task summary counts
    const projectsWithSummary = projects.map(p => ({
      ...p,
      taskSummary: {
        total: p.tasks.length,
        done: p.tasks.filter(t => t.status === 'DONE').length,
        inProgress: p.tasks.filter(t => t.status === 'IN_PROGRESS').length,
        todo: p.tasks.filter(t => t.status === 'TODO').length,
        overdue: p.tasks.filter(t => t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < new Date()).length
      }
    }));

    res.json({ projects: projectsWithSummary });
  } catch (err) {
    logger.error('Failed to fetch projects', { error: err.message });
    res.status(500).json({ error: 'Failed to fetch projects.' });
  }
});

/**
 * GET /api/projects/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      include: {
        manager: { select: { id: true, name: true, email: true } },
        tasks: { include: { assignee: { select: { id: true, name: true } } }, orderBy: { dueDate: 'asc' } }
      }
    });
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch project.' });
  }
});

/**
 * POST /api/projects
 */
router.post('/', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const { name, description, status, startDate, endDate, budget, managerId } = req.body;
    if (!name) return res.status(400).json({ error: 'Project name is required.' });

    const project = await prisma.project.create({
      data: { name, description, status: status || 'PLANNING', startDate: startDate ? new Date(startDate) : new Date(), endDate: endDate ? new Date(endDate) : null, budget: budget || 0, managerId: managerId || req.user.id }
    });

    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'PROJECT_CREATED', module: 'PMS', details: { projectId: project.id, name }, ipAddress: req.ip });
    res.status(201).json({ project });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create project.' });
  }
});

/**
 * PUT /api/projects/:id
 */
router.put('/:id', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const data = { ...req.body };
    if (data.startDate) data.startDate = new Date(data.startDate);
    if (data.endDate) data.endDate = new Date(data.endDate);
    const project = await prisma.project.update({ where: { id: req.params.id }, data });
    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'PROJECT_UPDATED', module: 'PMS', details: { projectId: project.id }, ipAddress: req.ip });
    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update project.' });
  }
});

/**
 * GET /api/projects/:id/health
 * AI-powered project health analysis
 */
router.get('/:id/health', async (req, res) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id }, include: { tasks: true } });
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const analysis = analyzeProjectHealth(project, project.tasks);

    // Update project health in DB
    await prisma.project.update({ where: { id: project.id }, data: { health: analysis.health } });

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role, action: 'PROJECT_HEALTH_ANALYZED', module: 'PMS',
      details: { projectId: project.id, health: analysis.health, risks: analysis.risks.length },
      aiGenerated: true, explainability: `Project health: ${analysis.health}. ${analysis.risks.length} risk(s) identified. Severity: ${analysis.severity}`,
      ipAddress: req.ip
    });

    res.json({ analysis });
  } catch (err) {
    res.status(500).json({ error: 'Failed to analyze project health.' });
  }
});

/**
 * POST /api/projects/:id/report
 * Generate a health report and optionally draft email to stakeholders
 */
router.post('/:id/report', async (req, res) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id }, include: { tasks: true, manager: true } });
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const analysis = analyzeProjectHealth(project, project.tasks);
    const report = generateHealthReport(project, analysis);

    // Draft status email
    const emailContent = draftEmail({
      type: 'STATUS_REPORT',
      data: { projectName: project.name, health: analysis.health, risks: analysis.risks, metrics: analysis.metrics }
    });

    const draft = await prisma.emailDraft.create({
      data: { toAddress: project.manager?.email || req.user.email, subject: emailContent.subject, body: emailContent.body, module: 'PMS', relatedId: project.id, createdByUserId: req.user.id }
    });

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role, action: 'PROJECT_REPORT_GENERATED', module: 'PMS',
      details: { projectId: project.id, health: analysis.health },
      aiGenerated: true, explainability: `Health report generated for ${project.name}. Status: ${analysis.health}`,
      ipAddress: req.ip
    });

    res.json({ report, analysis, emailDraft: draft });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate report.' });
  }
});

// ─── Task Sub-routes ────────────────────────────────────

/**
 * GET /api/projects/:id/tasks
 */
router.get('/:id/tasks', async (req, res) => {
  try {
    const tasks = await prisma.task.findMany({
      where: { projectId: req.params.id },
      include: { assignee: { select: { id: true, name: true } } },
      orderBy: { dueDate: 'asc' }
    });
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tasks.' });
  }
});

/**
 * POST /api/projects/:id/tasks
 */
router.post('/:id/tasks', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const { title, description, priority, dueDate, assigneeId, status } = req.body;
    if (!title) return res.status(400).json({ error: 'Task title is required.' });

    const task = await prisma.task.create({
      data: { title, description, priority: priority || 'MEDIUM', dueDate: dueDate ? new Date(dueDate) : null, assigneeId, status: status || 'TODO', projectId: req.params.id }
    });

    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'TASK_CREATED', module: 'PMS', details: { taskId: task.id, projectId: req.params.id, title }, ipAddress: req.ip });
    res.status(201).json({ task });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

/**
 * PUT /api/projects/:id/tasks/:taskId
 */
router.put('/:id/tasks/:taskId', async (req, res) => {
  try {
    const data = { ...req.body };
    if (data.dueDate) data.dueDate = new Date(data.dueDate);
    const task = await prisma.task.update({ where: { id: req.params.taskId }, data });
    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'TASK_UPDATED', module: 'PMS', details: { taskId: task.id, updates: Object.keys(req.body) }, ipAddress: req.ip });
    res.json({ task });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

/**
 * DELETE /api/projects/:id/tasks/:taskId
 */
router.delete('/:id/tasks/:taskId', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    await prisma.task.delete({ where: { id: req.params.taskId } });
    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'TASK_DELETED', module: 'PMS', details: { taskId: req.params.taskId }, ipAddress: req.ip });
    res.json({ message: 'Task deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

module.exports = router;
