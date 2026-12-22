/**
 * ============================================
 * Analytics Routes – Dashboard Data
 * ============================================
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

/**
 * GET /api/analytics/dashboard
 */
router.get('/dashboard', async (req, res) => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const [totalLeads, leadsToday, openPositions, activeProjects, overdueInvoices, totalCandidates, totalTasks, completedTasks] = await Promise.all([
      prisma.lead.count(),
      prisma.lead.count({ where: { createdAt: { gte: today } } }),
      prisma.candidate.count({ where: { status: { in: ['NEW', 'SCREENING', 'SHORTLISTED', 'INTERVIEW'] } } }),
      prisma.project.count({ where: { status: 'ACTIVE' } }),
      prisma.invoice.count({ where: { status: 'OVERDUE' } }),
      prisma.candidate.count(),
      prisma.task.count(),
      prisma.task.count({ where: { status: 'DONE' } })
    ]);

    // AI Insights (calculated from data)
    const wonLeads = await prisma.lead.count({ where: { status: 'WON' } });
    const conversionRate = totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 100) : 0;

    const redProjects = await prisma.project.count({ where: { health: 'RED' } });
    const totalProjects = await prisma.project.count();

    const overdueAmount = await prisma.invoice.aggregate({ where: { status: 'OVERDUE' }, _sum: { amount: true } });
    const totalRevenue = await prisma.invoice.aggregate({ where: { status: 'PAID' }, _sum: { amount: true } });

    res.json({
      summary: { totalLeads, leadsToday, openPositions, activeProjects, overdueInvoices, totalCandidates, totalTasks, completedTasks },
      insights: {
        conversionRate,
        atRiskProjects: redProjects,
        totalProjects,
        projectRiskPct: totalProjects > 0 ? Math.round((redProjects / totalProjects) * 100) : 0,
        overdueAmount: overdueAmount._sum.amount || 0,
        collectedRevenue: totalRevenue._sum.amount || 0,
        taskCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch dashboard data.' });
  }
});

/**
 * GET /api/analytics/lead-funnel
 */
router.get('/lead-funnel', async (req, res) => {
  try {
    const stages = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];
    const funnel = await Promise.all(stages.map(async (stage) => ({
      stage,
      count: await prisma.lead.count({ where: { status: stage } })
    })));
    res.json({ funnel });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch lead funnel.' });
  }
});

/**
 * GET /api/analytics/hiring-pipeline
 */
router.get('/hiring-pipeline', async (req, res) => {
  try {
    const stages = ['NEW', 'SCREENING', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED'];
    const pipeline = await Promise.all(stages.map(async (stage) => ({
      stage,
      count: await prisma.candidate.count({ where: { status: stage } })
    })));
    res.json({ pipeline });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch hiring pipeline.' });
  }
});

/**
 * GET /api/analytics/project-burndown
 */
router.get('/project-burndown', async (req, res) => {
  try {
    const projects = await prisma.project.findMany({ where: { status: 'ACTIVE' }, include: { tasks: true } });

    const burndown = projects.map(p => {
      const total = p.tasks.length;
      const done = p.tasks.filter(t => t.status === 'DONE').length;
      const inProgress = p.tasks.filter(t => t.status === 'IN_PROGRESS').length;
      return { project: p.name, total, done, inProgress, remaining: total - done, completionPct: total > 0 ? Math.round((done / total) * 100) : 0 };
    });

    res.json({ burndown });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch burndown data.' });
  }
});

/**
 * GET /api/analytics/revenue
 */
router.get('/revenue', async (req, res) => {
  try {
    // A seed import creates every invoice on the same day. Use the billing schedule.
    const invoices = await prisma.invoice.findMany({
      where: { status: { in: ['PAID', 'SENT', 'OVERDUE', 'PARTIAL'] } },
      orderBy: { dueDate: 'asc' }
    });
    const monthlyData = {};
    for (const inv of invoices) {
      const month = inv.dueDate.toLocaleString('en-IN', {
        month: 'short', year: 'numeric', timeZone: 'UTC'
      });
      const group = monthlyData[month] ||= { month, collected: 0, due: 0 };
      const paid = inv.status === 'PAID' ? inv.amount : inv.paidAmount;
      group.collected += paid;
      group.due += Math.max(0, inv.amount - paid);
    }

    res.json({ revenue: Object.values(monthlyData) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch revenue data.' });
  }
});

module.exports = router;
