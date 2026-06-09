/**
 * ============================================
 * Agent Command Route – Core NLP Endpoint
 * ============================================
 * Accepts natural language commands, classifies intent,
 * and routes to the correct module/service for execution.
 * This is the heart of the UniFlow AI Agent.
 */

const express = require('express');
const router = express.Router();
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');
const { createAuditLog } = require('../middleware/auditLogger');
const { classifyIntent, draftEmail, getHelpResponse } = require('../services/aiService');
const { scoreLeadMultiParam } = require('../services/leadScorer');
const { analyzeProjectHealth, generateHealthReport } = require('../services/projectAnalyzer');
const logger = require('../utils/logger');

router.use(authenticateToken);

/**
 * POST /api/agent/command
 * Process a natural language command
 */
router.post('/command', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    logger.info('Agent command received', { userId: req.user.id, message });

    // Step 1: Classify intent
    const intent = classifyIntent(message);
    logger.debug('Intent classified', intent);

    // Step 2: Execute based on intent
    let result;
    switch (intent.module) {
      case 'CRM':
        result = await handleCRM(intent, req.user);
        break;
      case 'HRMS':
        result = await handleHRMS(intent, req.user);
        break;
      case 'PMS':
        result = await handlePMS(intent, req.user);
        break;
      case 'FINANCE':
        result = await handleFinance(intent, req.user);
        break;
      case 'CROSS_MODULE':
        result = await handleCrossModule(intent, req.user);
        break;
      case 'GENERAL':
        result = handleGeneral(intent);
        break;
      default:
        result = { message: "I'm not sure how to handle that. Try asking for help!", suggestions: ['Show me help', 'What can you do?'] };
    }

    // Step 3: Audit log
    await createAuditLog({
      userId: req.user.id,
      userRole: req.user.role,
      action: `AGENT_COMMAND_${intent.action}`,
      module: intent.module,
      details: { message, intent: intent.action, confidence: intent.confidence },
      aiGenerated: true,
      explainability: `User command: "${message}" → Classified as ${intent.module}/${intent.action} with ${Math.round(intent.confidence * 100)}% confidence`,
      ipAddress: req.ip
    });

    res.json({
      intent,
      result,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    logger.error('Agent command failed', { error: err.message });
    res.status(500).json({ error: 'Failed to process command.', details: err.message });
  }
});

// ─── Module Handlers ────────────────────────────────────

async function handleCRM(intent, user) {
  switch (intent.action) {
    case 'LIST_LEADS': {
      const where = {};
      if (intent.entities.minScore) where.score = { gte: intent.entities.minScore };
      if (intent.entities.dateRange) {
        const now = new Date();
        if (intent.entities.dateRange === '7_DAYS') where.createdAt = { gte: new Date(now - 7 * 24 * 60 * 60 * 1000) };
        else if (intent.entities.dateRange === '30_DAYS') where.createdAt = { gte: new Date(now - 30 * 24 * 60 * 60 * 1000) };
        else if (intent.entities.dateRange === 'TODAY') {
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          where.createdAt = { gte: today };
        }
      }
      const leads = await prisma.lead.findMany({
        where, take: intent.entities.limit || 10, orderBy: { score: 'desc' },
        include: { assignedTo: { select: { name: true } } }
      });
      return {
        type: 'table',
        title: `Found ${leads.length} lead(s)`,
        data: leads.map(l => ({ name: l.name, company: l.company, score: l.score, status: l.status, source: l.source })),
        message: leads.length > 0 ? `Here are your ${leads.length} matching leads, sorted by score:` : 'No leads found matching your criteria.',
        suggestions: ['Score a specific lead', 'Draft follow-up for top lead', 'Show sales pipeline']
      };
    }

    case 'SCORE_LEAD': {
      const leads = await prisma.lead.findMany({ take: 5, orderBy: { createdAt: 'desc' } });
      const scored = leads.map(l => {
        const s = scoreLeadMultiParam(l);
        return { name: l.name, company: l.company, previousScore: l.score, newScore: s.totalScore, explanation: s.explanation };
      });
      // Update in DB
      for (const lead of leads) {
        const s = scoreLeadMultiParam(lead);
        await prisma.lead.update({ where: { id: lead.id }, data: { score: s.totalScore } });
      }
      return { type: 'scored_leads', title: 'Lead Scoring Results', data: scored, message: `Scored ${scored.length} leads using multi-parameter AI analysis.` };
    }

    case 'DRAFT_FOLLOWUP': {
      const lead = await prisma.lead.findFirst({ orderBy: { score: 'desc' }, where: { status: { not: 'WON' } } });
      if (!lead) return { message: 'No leads available for follow-up.' };
      const emailContent = draftEmail({ type: 'FOLLOW_UP', data: { leadName: lead.name, company: lead.company, score: lead.score, notes: lead.notes } });
      await prisma.emailDraft.create({ data: { toAddress: lead.email, subject: emailContent.subject, body: emailContent.body, module: 'CRM', relatedId: lead.id, createdByUserId: user.id } });
      return { type: 'email_draft', title: 'Follow-up Email Drafted', email: emailContent, lead: { name: lead.name, company: lead.company, score: lead.score }, message: `Draft follow-up email created for ${lead.name} (${lead.company}).`, suggestions: ['Edit and send this email', 'Draft for another lead'] };
    }

    default:
      return { message: 'CRM action recognized but not yet implemented.', action: intent.action };
  }
}

async function handleHRMS(intent, user) {
  switch (intent.action) {
    case 'LIST_CANDIDATES': {
      const candidates = await prisma.candidate.findMany({ take: 10, orderBy: { score: 'desc' } });
      return {
        type: 'table', title: `${candidates.length} Candidate(s)`,
        data: candidates.map(c => {
          const skills = typeof c.skills === 'string' ? JSON.parse(c.skills) : (c.skills || []);
          return { name: c.name, role: c.jobRole || 'N/A', score: c.score, status: c.status, experience: `${c.experience} yrs`, skills: skills.slice(0, 5).join(', ') };
        }),
        message: candidates.length > 0 ? 'Here are your candidates:' : 'No candidates found.'
      };
    }

    case 'SCREEN_RESUMES': {
      const jobRole = intent.entities.jobRole || 'Software Developer';
      const candidates = await prisma.candidate.findMany({ where: { status: { not: 'REJECTED' } }, take: 10 });
      if (candidates.length === 0) return { message: 'No candidates available for screening. Upload resumes first.' };

      const commonSkills = { 'React Developer': ['React', 'JavaScript', 'TypeScript', 'CSS', 'HTML', 'Node.js', 'Git'], 'Full Stack Developer': ['React', 'Node.js', 'Python', 'SQL', 'AWS', 'Docker', 'Git'], 'Software Developer': ['JavaScript', 'Python', 'Java', 'SQL', 'Git', 'REST', 'Agile'] };
      const skills = commonSkills[jobRole] || commonSkills['Software Developer'];

      const ranked = candidates.map(c => {
        const candidateSkills = typeof c.skills === 'string' ? JSON.parse(c.skills) : (c.skills || []);
        const candidateSkillsLower = candidateSkills.map(s => s.toLowerCase());
        const matched = skills.filter(s => candidateSkillsLower.includes(s.toLowerCase()));
        const score = Math.min(100, Math.round((matched.length / skills.length) * 50 + Math.min(30, c.experience * 6) + 15));
        return { ...c, skills: candidateSkills, aiScore: score, matchedSkills: matched };
      }).sort((a, b) => b.aiScore - a.aiScore);

      return {
        type: 'ranked_candidates', title: `Screening Results for ${jobRole}`,
        data: ranked.map((c, i) => ({ rank: i + 1, name: c.name, score: c.aiScore, matchedSkills: c.matchedSkills.join(', '), experience: `${c.experience} yrs` })),
        message: `Screened ${ranked.length} candidates for ${jobRole}. Top match: ${ranked[0]?.name} (${ranked[0]?.aiScore}/100)`,
        suggestions: ['Draft interview invite for top candidate', 'Screen for different role']
      };
    }

    case 'DRAFT_INTERVIEW': {
      const candidate = await prisma.candidate.findFirst({ orderBy: { score: 'desc' }, where: { status: { in: ['SHORTLISTED', 'SCREENING'] } } });
      if (!candidate) return { message: 'No shortlisted candidates found.' };
      const emailContent = draftEmail({ type: 'INTERVIEW_INVITE', data: { candidateName: candidate.name, jobRole: candidate.jobRole } });
      await prisma.emailDraft.create({ data: { toAddress: candidate.email, subject: emailContent.subject, body: emailContent.body, module: 'HRMS', relatedId: candidate.id, createdByUserId: user.id } });
      return { type: 'email_draft', title: 'Interview Invitation Drafted', email: emailContent, candidate: { name: candidate.name, role: candidate.jobRole }, message: `Interview invitation drafted for ${candidate.name}.` };
    }

    default:
      return { message: 'HR action recognized but details not specified.', action: intent.action };
  }
}

async function handlePMS(intent, user) {
  switch (intent.action) {
    case 'LIST_PROJECTS': {
      const projects = await prisma.project.findMany({ include: { tasks: true, manager: { select: { name: true } } } });
      return {
        type: 'table', title: `${projects.length} Project(s)`,
        data: projects.map(p => ({ name: p.name, status: p.status, health: p.health, tasks: `${p.tasks.filter(t => t.status === 'DONE').length}/${p.tasks.length}`, budget: `₹${(p.budget || 0).toLocaleString('en-IN')}`, manager: p.manager?.name || 'N/A' })),
        message: 'Here are your projects:'
      };
    }

    case 'CHECK_DELAYS': {
      const projects = await prisma.project.findMany({ where: { health: { in: ['RED', 'YELLOW'] } }, include: { tasks: true } });
      const delayed = projects.map(p => {
        const analysis = analyzeProjectHealth(p, p.tasks);
        return { name: p.name, health: analysis.health, severity: analysis.severity, risks: analysis.risks, daysRemaining: analysis.metrics.daysRemaining, taskCompletion: `${analysis.metrics.taskCompletionPct}%` };
      });
      return {
        type: 'alerts', title: `${delayed.length} Delayed/At-Risk Project(s)`,
        data: delayed,
        message: delayed.length > 0 ? `Found ${delayed.length} project(s) with issues:` : 'All projects are on track! 🎉',
        suggestions: delayed.length > 0 ? ['Generate report for delayed projects', 'Draft status email to stakeholders'] : []
      };
    }

    case 'GENERATE_REPORT': {
      const project = await prisma.project.findFirst({ orderBy: { updatedAt: 'desc' }, include: { tasks: true } });
      if (!project) return { message: 'No projects found.' };
      const analysis = analyzeProjectHealth(project, project.tasks);
      const report = generateHealthReport(project, analysis);
      return { type: 'report', title: `Health Report: ${project.name}`, report, analysis, message: `Report generated for ${project.name}.` };
    }

    case 'DRAFT_STATUS_EMAIL': {
      const projects = await prisma.project.findMany({ where: { health: 'RED' }, include: { tasks: true, manager: true } });
      if (projects.length === 0) return { message: 'No critical projects to report on.' };
      const p = projects[0];
      const analysis = analyzeProjectHealth(p, p.tasks);
      const emailContent = draftEmail({ type: 'STATUS_REPORT', data: { projectName: p.name, health: analysis.health, risks: analysis.risks, metrics: analysis.metrics } });
      await prisma.emailDraft.create({ data: { toAddress: p.manager?.email || user.email, subject: emailContent.subject, body: emailContent.body, module: 'PMS', relatedId: p.id, createdByUserId: user.id } });
      return { type: 'email_draft', title: 'Status Email Drafted', email: emailContent, message: `Status email drafted for ${p.name}.` };
    }

    default:
      return { message: 'Project action recognized.', action: intent.action };
  }
}

async function handleFinance(intent, user) {
  switch (intent.action) {
    case 'LIST_INVOICES':
    case 'LIST_OVERDUE': {
      const where = intent.action === 'LIST_OVERDUE' ? { status: 'OVERDUE' } : {};
      const invoices = await prisma.invoice.findMany({ where, orderBy: { dueDate: 'asc' }, take: 15 });
      // Auto-detect overdue
      const now = new Date();
      for (const inv of invoices) {
        if (inv.status === 'SENT' && new Date(inv.dueDate) < now) {
          await prisma.invoice.update({ where: { id: inv.id }, data: { status: 'OVERDUE' } });
          inv.status = 'OVERDUE';
        }
      }
      const filtered = intent.action === 'LIST_OVERDUE' ? invoices.filter(i => i.status === 'OVERDUE') : invoices;
      return {
        type: 'table', title: `${filtered.length} Invoice(s)`,
        data: filtered.map(i => ({ invoice: i.invoiceNumber, client: i.clientName, amount: `₹${i.amount.toLocaleString('en-IN')}`, dueDate: new Date(i.dueDate).toLocaleDateString('en-IN'), status: i.status, reminders: i.reminderCount })),
        message: filtered.length > 0 ? `Found ${filtered.length} invoice(s):` : 'No invoices found.',
        suggestions: filtered.length > 0 ? ['Generate follow-up for overdue invoices', 'Schedule reminders'] : []
      };
    }

    case 'DRAFT_FOLLOWUP': {
      const invoice = await prisma.invoice.findFirst({ where: { status: 'OVERDUE' }, orderBy: { dueDate: 'asc' } });
      if (!invoice) return { message: 'No overdue invoices found.' };
      const emailContent = draftEmail({ type: 'PAYMENT_REMINDER', data: { clientName: invoice.clientName, invoiceNumber: invoice.invoiceNumber, amount: invoice.amount, dueDate: invoice.dueDate, reminderCount: invoice.reminderCount } });
      await prisma.emailDraft.create({ data: { toAddress: invoice.clientEmail, subject: emailContent.subject, body: emailContent.body, module: 'FINANCE', relatedId: invoice.id, createdByUserId: user.id } });
      await prisma.invoice.update({ where: { id: invoice.id }, data: { reminderCount: { increment: 1 }, lastReminderDate: now } });
      return { type: 'email_draft', title: 'Payment Follow-up Drafted', email: emailContent, invoice: { number: invoice.invoiceNumber, client: invoice.clientName, amount: invoice.amount }, message: `Follow-up email drafted for ${invoice.clientName} (${invoice.invoiceNumber}).` };
    }

    default:
      return { message: 'Finance action recognized.', action: intent.action };
  }
}

async function handleCrossModule(intent, user) {
  // Cross-module workflow: Lead → Project → Hire
  const steps = [];

  // Step 1: Get top lead
  const lead = await prisma.lead.findFirst({ orderBy: { score: 'desc' }, where: { status: { in: ['QUALIFIED', 'PROPOSAL', 'NEGOTIATION'] } } });
  if (lead) {
    steps.push({ step: 1, module: 'CRM', action: 'Lead identified', details: { name: lead.name, company: lead.company, score: lead.score } });
    await prisma.lead.update({ where: { id: lead.id }, data: { status: 'WON' } });
    steps.push({ step: 2, module: 'CRM', action: 'Lead converted to WON', details: { name: lead.name } });
  }

  // Step 2: Create project
  const project = await prisma.project.create({
    data: { name: `Project for ${lead?.company || 'New Client'}`, description: `Auto-created from cross-module workflow`, status: 'PLANNING', startDate: new Date(), endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), budget: lead?.budget || 500000, managerId: user.id }
  });
  steps.push({ step: 3, module: 'PMS', action: 'Project created', details: { name: project.name, budget: project.budget } });

  // Step 3: Check candidates
  const candidates = await prisma.candidate.findMany({ where: { status: { in: ['SHORTLISTED', 'NEW'] } }, take: 3, orderBy: { score: 'desc' } });
  if (candidates.length > 0) {
    steps.push({ step: 4, module: 'HRMS', action: `${candidates.length} candidate(s) available for assignment`, details: candidates.map(c => ({ name: c.name, score: c.score })) });
  }

  // Step 4: Create initial tasks
  const tasks = ['Requirements gathering', 'Team onboarding', 'Sprint planning', 'Development kickoff'];
  for (const title of tasks) {
    await prisma.task.create({ data: { title, projectId: project.id, status: 'TODO', priority: 'HIGH', dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) } });
  }
  steps.push({ step: 5, module: 'PMS', action: 'Initial tasks created', details: { count: tasks.length } });

  return {
    type: 'workflow',
    title: 'Cross-Module Workflow Executed',
    steps,
    message: `✅ Full onboarding workflow completed:\n• Lead converted\n• Project created\n• ${candidates.length} candidate(s) identified\n• ${tasks.length} initial tasks created`,
    suggestions: ['View project details', 'Screen resumes for this project', 'Generate invoice for client']
  };
}

function handleGeneral(intent) {
  if (intent.action === 'HELP') {
    return getHelpResponse().result;
  }
  if (intent.action === 'DASHBOARD_SUMMARY') {
    return { type: 'redirect', target: '/dashboard', message: 'Redirecting to dashboard for a complete overview.' };
  }
  return {
    message: "I didn't quite understand that. Here are some things I can help with:",
    suggestions: [
      'Show me high-scoring leads',
      'Screen resumes for React Developer',
      'Which projects are delayed?',
      'Show overdue invoices',
      'Help'
    ]
  };
}

module.exports = router;
