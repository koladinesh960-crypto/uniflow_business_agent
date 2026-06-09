/**
 * ============================================
 * Project Analyzer Service
 * ============================================
 * Analyzes project health based on timeline adherence,
 * budget burn rate, task completion, and overdue tasks.
 * Returns health status with risks and recommendations.
 */

const logger = require('../utils/logger');

/**
 * Analyze project health comprehensively.
 * @param {Object} project - Project data with tasks
 * @param {Array} tasks - Array of task objects
 * @returns {Object} { health, metrics, risks, recommendations, severity }
 */
function analyzeProjectHealth(project, tasks = []) {
  const now = new Date();
  const metrics = calculateMetrics(project, tasks, now);
  const risks = identifyRisks(project, tasks, metrics, now);
  const health = determineHealth(metrics, risks);
  const recommendations = generateRecommendations(metrics, risks, health);
  const severity = risks.length === 0 ? 'NONE' : risks.some(r => r.level === 'CRITICAL') ? 'CRITICAL' : risks.some(r => r.level === 'HIGH') ? 'HIGH' : 'MEDIUM';

  logger.debug('Project health analyzed', { projectId: project.id, health, severity });

  return { health, metrics, risks, recommendations, severity };
}

function calculateMetrics(project, tasks, now) {
  // Timeline metrics
  const startDate = project.startDate ? new Date(project.startDate) : now;
  const endDate = project.endDate ? new Date(project.endDate) : new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const totalDuration = endDate.getTime() - startDate.getTime();
  const elapsed = now.getTime() - startDate.getTime();
  const timeElapsedPct = Math.min(100, Math.max(0, Math.round((elapsed / totalDuration) * 100)));
  const daysRemaining = Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const isOverdue = now > endDate;

  // Task metrics
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(t => t.status === 'DONE').length;
  const inProgressTasks = tasks.filter(t => t.status === 'IN_PROGRESS').length;
  const todoTasks = tasks.filter(t => t.status === 'TODO').length;
  const taskCompletionPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // Overdue tasks
  const overdueTasks = tasks.filter(t => {
    if (t.status === 'DONE') return false;
    if (!t.dueDate) return false;
    return new Date(t.dueDate) < now;
  });

  // Budget metrics
  const budget = project.budget || 0;
  const spent = project.spent || 0;
  const budgetUsedPct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
  const budgetRemaining = Math.max(0, budget - spent);
  const burnRate = timeElapsedPct > 0 ? Math.round(budgetUsedPct / timeElapsedPct * 100) / 100 : 0;

  return {
    timeElapsedPct,
    daysRemaining,
    isOverdue,
    totalTasks,
    doneTasks,
    inProgressTasks,
    todoTasks,
    taskCompletionPct,
    overdueTaskCount: overdueTasks.length,
    overdueTasks: overdueTasks.map(t => ({ id: t.id, title: t.title, dueDate: t.dueDate })),
    budgetUsedPct,
    budgetRemaining,
    burnRate,
    budget,
    spent
  };
}

function identifyRisks(project, tasks, metrics, now) {
  const risks = [];

  // Timeline risk
  if (metrics.isOverdue) {
    risks.push({ type: 'TIMELINE', level: 'CRITICAL', message: 'Project is past its deadline.' });
  } else if (metrics.timeElapsedPct > metrics.taskCompletionPct + 20) {
    risks.push({ type: 'TIMELINE', level: 'HIGH', message: `Timeline is ${metrics.timeElapsedPct}% elapsed but only ${metrics.taskCompletionPct}% of tasks are done.` });
  } else if (metrics.daysRemaining < 14 && metrics.taskCompletionPct < 80) {
    risks.push({ type: 'TIMELINE', level: 'MEDIUM', message: `Only ${metrics.daysRemaining} days left with ${100 - metrics.taskCompletionPct}% tasks remaining.` });
  }

  // Budget risk
  if (metrics.budgetUsedPct > 100) {
    risks.push({ type: 'BUDGET', level: 'CRITICAL', message: `Budget overrun: ₹${metrics.spent.toLocaleString('en-IN')} spent of ₹${metrics.budget.toLocaleString('en-IN')} budget (${metrics.budgetUsedPct}%).` });
  } else if (metrics.burnRate > 1.3) {
    risks.push({ type: 'BUDGET', level: 'HIGH', message: `High burn rate (${metrics.burnRate}x). Spending faster than timeline progress.` });
  } else if (metrics.budgetUsedPct > 80 && metrics.taskCompletionPct < 60) {
    risks.push({ type: 'BUDGET', level: 'MEDIUM', message: `${metrics.budgetUsedPct}% of budget used but only ${metrics.taskCompletionPct}% tasks done.` });
  }

  // Task risk
  if (metrics.overdueTaskCount > 0) {
    const level = metrics.overdueTaskCount >= 3 ? 'HIGH' : 'MEDIUM';
    risks.push({ type: 'TASKS', level, message: `${metrics.overdueTaskCount} task(s) are overdue.` });
  }

  // Resource risk
  if (metrics.totalTasks > 0 && metrics.inProgressTasks === 0 && metrics.todoTasks > 0) {
    risks.push({ type: 'RESOURCE', level: 'MEDIUM', message: 'No tasks currently in progress despite pending work.' });
  }

  return risks;
}

function determineHealth(metrics, risks) {
  if (risks.some(r => r.level === 'CRITICAL')) return 'RED';
  if (risks.some(r => r.level === 'HIGH')) return 'RED';
  if (risks.length >= 2) return 'YELLOW';
  if (risks.length === 1 && risks[0].level === 'MEDIUM') return 'YELLOW';
  return 'GREEN';
}

function generateRecommendations(metrics, risks, health) {
  const recs = [];

  if (health === 'RED') {
    recs.push('🚨 Escalate to project sponsor and schedule an emergency review meeting.');
  }

  risks.forEach(risk => {
    switch (risk.type) {
      case 'TIMELINE':
        recs.push('📅 Review and re-prioritize remaining tasks. Consider reducing scope or extending deadline.');
        break;
      case 'BUDGET':
        recs.push('💰 Conduct a budget review. Identify non-essential expenses that can be deferred.');
        break;
      case 'TASKS':
        recs.push('📋 Address overdue tasks immediately. Reassign if current owners are blocked.');
        break;
      case 'RESOURCE':
        recs.push('👥 Review resource allocation. Ensure team members have clear next tasks.');
        break;
    }
  });

  if (health === 'GREEN') {
    recs.push('✅ Project is on track. Continue monitoring weekly.');
  }

  return [...new Set(recs)];
}

/**
 * Generate a formatted project health report.
 * @param {Object} project - Project data
 * @param {Object} analysis - Result from analyzeProjectHealth
 * @returns {string} Formatted report text
 */
function generateHealthReport(project, analysis) {
  const { metrics, risks, recommendations, health } = analysis;
  const healthEmoji = health === 'GREEN' ? '🟢' : health === 'YELLOW' ? '🟡' : '🔴';

  return `
═══════════════════════════════════════════
  PROJECT HEALTH REPORT
  ${project.name}
  Generated: ${new Date().toLocaleDateString('en-IN')}
═══════════════════════════════════════════

Status: ${healthEmoji} ${health}

📊 METRICS
  • Timeline: ${metrics.timeElapsedPct}% elapsed, ${metrics.daysRemaining} days remaining
  • Tasks: ${metrics.doneTasks}/${metrics.totalTasks} completed (${metrics.taskCompletionPct}%)
  • In Progress: ${metrics.inProgressTasks} | Todo: ${metrics.todoTasks}
  • Overdue Tasks: ${metrics.overdueTaskCount}
  • Budget: ₹${metrics.spent.toLocaleString('en-IN')} / ₹${metrics.budget.toLocaleString('en-IN')} (${metrics.budgetUsedPct}%)
  • Burn Rate: ${metrics.burnRate}x

⚠️ RISKS (${risks.length})
${risks.length > 0 ? risks.map(r => `  [${r.level}] ${r.type}: ${r.message}`).join('\n') : '  None identified'}

💡 RECOMMENDATIONS
${recommendations.map(r => `  ${r}`).join('\n')}

═══════════════════════════════════════════
  `.trim();
}

module.exports = { analyzeProjectHealth, generateHealthReport };
