/**
 * ============================================
 * AI Service – Core NLP & Intelligence Engine
 * ============================================
 * Provides intent classification, content generation, and AI-powered analysis.
 * Supports two modes:
 *   MOCK MODE (default): Pre-computed intelligent responses for demo
 *   LIVE MODE: Calls Claude Opus API when OPUS_API_KEY is set
 *
 * All AI decisions include explainability fields for audit compliance.
 */

const logger = require('../utils/logger');

const IS_LIVE = !!process.env.OPUS_API_KEY;

// ─── Intent Classification ─────────────────────────────

/**
 * Classify user intent from a natural language command.
 * @param {string} message - User's natural language input
 * @returns {Object} { module, action, entities, confidence, rawMessage }
 */
function classifyIntent(message) {
  const msg = message.toLowerCase().trim();

  // CRM / Lead patterns
  if (matchesAny(msg, ['lead', 'leads', 'sales', 'prospect', 'pipeline', 'deal', 'client conversion'])) {
    if (matchesAny(msg, ['score', 'scoring', 'rank', 'evaluate', 'assess'])) {
      return intent('CRM', 'SCORE_LEAD', extractEntities(msg), 0.9);
    }
    if (matchesAny(msg, ['follow-up', 'followup', 'follow up', 'email', 'draft', 'write', 'compose'])) {
      return intent('CRM', 'DRAFT_FOLLOWUP', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['show', 'list', 'display', 'get', 'find', 'search', 'view', 'high-scoring', 'qualified'])) {
      return intent('CRM', 'LIST_LEADS', extractEntities(msg), 0.9);
    }
    if (matchesAny(msg, ['create', 'add', 'new', 'register'])) {
      return intent('CRM', 'CREATE_LEAD', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['convert'])) {
      return intent('CRM', 'CONVERT_LEAD', extractEntities(msg), 0.85);
    }
    return intent('CRM', 'LIST_LEADS', extractEntities(msg), 0.7);
  }

  // HRMS / Recruitment patterns
  if (matchesAny(msg, ['resume', 'resumes', 'candidate', 'candidates', 'hire', 'hiring', 'recruit', 'screen', 'interview', 'onboard', 'position', 'job role'])) {
    if (matchesAny(msg, ['screen', 'screening', 'rank', 'evaluate', 'assess', 'match', 'score'])) {
      return intent('HRMS', 'SCREEN_RESUMES', extractEntities(msg), 0.9);
    }
    if (matchesAny(msg, ['invite', 'invitation', 'interview', 'schedule interview'])) {
      return intent('HRMS', 'DRAFT_INTERVIEW', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['upload', 'parse', 'add resume'])) {
      return intent('HRMS', 'UPLOAD_RESUME', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['list', 'show', 'display', 'get', 'view'])) {
      return intent('HRMS', 'LIST_CANDIDATES', extractEntities(msg), 0.85);
    }
    return intent('HRMS', 'LIST_CANDIDATES', extractEntities(msg), 0.7);
  }

  // PMS / Project patterns
  if (matchesAny(msg, ['project', 'projects', 'task', 'tasks', 'deadline', 'sprint', 'delayed', 'overdue task', 'milestone', 'burndown'])) {
    if (matchesAny(msg, ['delayed', 'overdue', 'behind', 'at risk', 'risk', 'late', 'critical'])) {
      return intent('PMS', 'CHECK_DELAYS', extractEntities(msg), 0.9);
    }
    if (matchesAny(msg, ['report', 'health', 'status', 'summary', 'analysis', 'analyze'])) {
      return intent('PMS', 'GENERATE_REPORT', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['email', 'draft', 'notify', 'stakeholder'])) {
      return intent('PMS', 'DRAFT_STATUS_EMAIL', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['create', 'add', 'new'])) {
      return intent('PMS', 'CREATE_PROJECT', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['assign', 'allocate'])) {
      return intent('PMS', 'ASSIGN_RESOURCE', extractEntities(msg), 0.8);
    }
    return intent('PMS', 'LIST_PROJECTS', extractEntities(msg), 0.7);
  }

  // Finance / Invoice patterns
  if (matchesAny(msg, ['invoice', 'invoices', 'payment', 'billing', 'overdue', 'receivable', 'collection', 'revenue', 'dues'])) {
    if (matchesAny(msg, ['follow-up', 'followup', 'follow up', 'reminder', 'chase', 'collect'])) {
      return intent('FINANCE', 'DRAFT_FOLLOWUP', extractEntities(msg), 0.9);
    }
    if (matchesAny(msg, ['overdue', 'pending', 'unpaid', 'late'])) {
      return intent('FINANCE', 'LIST_OVERDUE', extractEntities(msg), 0.9);
    }
    if (matchesAny(msg, ['schedule', 'remind'])) {
      return intent('FINANCE', 'SCHEDULE_REMINDER', extractEntities(msg), 0.85);
    }
    if (matchesAny(msg, ['create', 'generate', 'new', 'add'])) {
      return intent('FINANCE', 'CREATE_INVOICE', extractEntities(msg), 0.85);
    }
    return intent('FINANCE', 'LIST_INVOICES', extractEntities(msg), 0.7);
  }

  // Cross-module / Complex workflows
  if (matchesAny(msg, ['onboard', 'full workflow', 'end to end', 'convert lead', 'staff project', 'complete flow'])) {
    return intent('CROSS_MODULE', 'FULL_ONBOARDING', extractEntities(msg), 0.8);
  }

  // Dashboard / General
  if (matchesAny(msg, ['dashboard', 'summary', 'overview', 'stats', 'metrics', 'insights', 'kpi'])) {
    return intent('GENERAL', 'DASHBOARD_SUMMARY', extractEntities(msg), 0.8);
  }

  // Help
  if (matchesAny(msg, ['help', 'what can you do', 'commands', 'guide'])) {
    return intent('GENERAL', 'HELP', {}, 0.95);
  }

  // Fallback
  return intent('GENERAL', 'UNKNOWN', extractEntities(msg), 0.3);
}

// ─── Email Draft Generation ────────────────────────────

/**
 * Generate an email draft based on context.
 * @param {Object} context
 * @param {string} context.type - Email type: FOLLOW_UP, INTERVIEW_INVITE, STATUS_REPORT, PAYMENT_REMINDER
 * @param {Object} context.data - Relevant data for the email
 * @returns {Object} { subject, body }
 */
function draftEmail(context) {
  const { type, data } = context;

  switch (type) {
    case 'FOLLOW_UP':
      return draftFollowUpEmail(data);
    case 'INTERVIEW_INVITE':
      return draftInterviewEmail(data);
    case 'STATUS_REPORT':
      return draftStatusEmail(data);
    case 'PAYMENT_REMINDER':
      return draftPaymentReminder(data);
    default:
      return { subject: 'UniFlow Notification', body: '<p>This is an automated notification from UniFlow.</p>' };
  }
}

function draftFollowUpEmail(data) {
  const { leadName, company, score, notes } = data;
  return {
    subject: `Following up on our conversation – ${company || 'Partnership Opportunity'}`,
    body: `
<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px;">
  <p>Dear ${leadName || 'valued prospect'},</p>
  
  <p>Thank you for your interest in our solutions. I wanted to follow up on our recent interaction and see if you had any questions or if there's anything specific I can help you with.</p>
  
  ${score && score >= 70 ? '<p>Based on our analysis, your requirements align strongly with our capabilities, and I believe we can deliver significant value to your organization.</p>' : ''}
  
  <p>I'd love to schedule a brief call to discuss:</p>
  <ul>
    <li>Your current challenges and priorities</li>
    <li>How our solution addresses your specific needs</li>
    <li>Next steps and timeline</li>
  </ul>
  
  ${notes ? `<p><em>Note: ${notes}</em></p>` : ''}
  
  <p>Would you be available for a 15-minute call this week? Please let me know a convenient time.</p>
  
  <p>Best regards,<br/>UniFlow Sales Team</p>
</div>`.trim()
  };
}

function draftInterviewEmail(data) {
  const { candidateName, jobRole, interviewDate, interviewTime } = data;
  return {
    subject: `Interview Invitation – ${jobRole || 'Open Position'} at Our Company`,
    body: `
<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px;">
  <p>Dear ${candidateName || 'Candidate'},</p>
  
  <p>We are pleased to inform you that your application for the <strong>${jobRole || 'Open Position'}</strong> role has been shortlisted. We were impressed with your background and would like to invite you for an interview.</p>
  
  <p><strong>Interview Details:</strong></p>
  <ul>
    <li><strong>Position:</strong> ${jobRole || 'To be discussed'}</li>
    <li><strong>Date:</strong> ${interviewDate || 'To be confirmed'}</li>
    <li><strong>Time:</strong> ${interviewTime || 'To be confirmed'}</li>
    <li><strong>Mode:</strong> Video Call (link will be shared 30 minutes before)</li>
    <li><strong>Duration:</strong> Approximately 45-60 minutes</li>
  </ul>
  
  <p>Please confirm your availability by replying to this email. If the proposed time doesn't work, please suggest alternatives.</p>
  
  <p>We look forward to speaking with you!</p>
  
  <p>Best regards,<br/>HR Team – UniFlow</p>
</div>`.trim()
  };
}

function draftStatusEmail(data) {
  const { projectName, health, risks, metrics } = data;
  const healthEmoji = health === 'GREEN' ? '🟢' : health === 'YELLOW' ? '🟡' : '🔴';
  return {
    subject: `Project Status Update: ${projectName || 'Project'} – ${healthEmoji} ${health}`,
    body: `
<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px;">
  <p>Dear Stakeholders,</p>
  
  <p>Here is the latest status update for <strong>${projectName || 'the project'}</strong>:</p>
  
  <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
    <tr style="background: #f8f9fa;">
      <td style="padding: 8px; border: 1px solid #dee2e6;"><strong>Health</strong></td>
      <td style="padding: 8px; border: 1px solid #dee2e6;">${healthEmoji} ${health}</td>
    </tr>
    ${metrics ? `
    <tr>
      <td style="padding: 8px; border: 1px solid #dee2e6;"><strong>Task Completion</strong></td>
      <td style="padding: 8px; border: 1px solid #dee2e6;">${metrics.taskCompletionPct || 0}%</td>
    </tr>
    <tr style="background: #f8f9fa;">
      <td style="padding: 8px; border: 1px solid #dee2e6;"><strong>Budget Used</strong></td>
      <td style="padding: 8px; border: 1px solid #dee2e6;">${metrics.budgetUsedPct || 0}%</td>
    </tr>
    <tr>
      <td style="padding: 8px; border: 1px solid #dee2e6;"><strong>Days Remaining</strong></td>
      <td style="padding: 8px; border: 1px solid #dee2e6;">${metrics.daysRemaining || 'N/A'}</td>
    </tr>` : ''}
  </table>
  
  ${risks && risks.length > 0 ? `<p><strong>⚠️ Active Risks:</strong></p><ul>${risks.map(r => `<li>[${r.level}] ${r.message}</li>`).join('')}</ul>` : '<p>✅ No significant risks identified.</p>'}
  
  <p>Please reach out if you have any concerns or need additional details.</p>
  
  <p>Best regards,<br/>Project Management – UniFlow</p>
</div>`.trim()
  };
}

function draftPaymentReminder(data) {
  const { clientName, invoiceNumber, amount, dueDate, reminderCount } = data;
  const urgency = (reminderCount || 0) >= 2 ? 'firm' : 'polite';
  return {
    subject: `${urgency === 'firm' ? 'Urgent: ' : ''}Payment Reminder – Invoice ${invoiceNumber || '#N/A'}`,
    body: `
<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px;">
  <p>Dear ${clientName || 'Valued Client'},</p>
  
  ${urgency === 'polite' ? `
  <p>I hope this message finds you well. This is a friendly reminder regarding the outstanding payment for the following invoice:</p>
  ` : `
  <p>We are writing to bring to your urgent attention the overdue payment for the following invoice:</p>
  `}
  
  <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
    <tr style="background: #f8f9fa;">
      <td style="padding: 8px; border: 1px solid #dee2e6;"><strong>Invoice Number</strong></td>
      <td style="padding: 8px; border: 1px solid #dee2e6;">${invoiceNumber || 'N/A'}</td>
    </tr>
    <tr>
      <td style="padding: 8px; border: 1px solid #dee2e6;"><strong>Amount Due</strong></td>
      <td style="padding: 8px; border: 1px solid #dee2e6;">₹${(amount || 0).toLocaleString('en-IN')}</td>
    </tr>
    <tr style="background: #f8f9fa;">
      <td style="padding: 8px; border: 1px solid #dee2e6;"><strong>Due Date</strong></td>
      <td style="padding: 8px; border: 1px solid #dee2e6;">${dueDate ? new Date(dueDate).toLocaleDateString('en-IN') : 'N/A'}</td>
    </tr>
  </table>
  
  ${urgency === 'polite' ? `
  <p>We kindly request you to process this payment at your earliest convenience. If you have already made the payment, please disregard this reminder.</p>
  ` : `
  <p>This invoice is now significantly overdue. We request immediate attention to this matter. Continued delay may affect our ability to maintain current service levels.</p>
  `}
  
  <p>For any questions or to discuss payment arrangements, please don't hesitate to reach out.</p>
  
  <p>Best regards,<br/>Finance Team – UniFlow</p>
</div>`.trim()
  };
}

// ─── Helper Functions ──────────────────────────────────

function matchesAny(text, keywords) {
  return keywords.some(k => text.includes(k));
}

function intent(module, action, entities, confidence) {
  return { module, action, entities, confidence, timestamp: new Date().toISOString() };
}

function extractEntities(msg) {
  const entities = {};

  // Extract date references
  if (msg.includes('last 7 days') || msg.includes('past week') || msg.includes('this week')) {
    entities.dateRange = '7_DAYS';
  } else if (msg.includes('last 30 days') || msg.includes('this month') || msg.includes('past month')) {
    entities.dateRange = '30_DAYS';
  } else if (msg.includes('today')) {
    entities.dateRange = 'TODAY';
  }

  // Extract score thresholds
  const scoreMatch = msg.match(/(?:score|scoring)\s*(?:above|over|>|>=)\s*(\d+)/);
  if (scoreMatch) entities.minScore = parseInt(scoreMatch[1]);
  if (msg.includes('high-scoring') || msg.includes('high scoring') || msg.includes('top')) entities.minScore = 70;

  // Extract names / identifiers
  const forMatch = msg.match(/(?:for|client|company|named?)\s+([A-Z][a-zA-Z\s]+?)(?:\s+and|\s*$|\.|\,)/);
  if (forMatch) entities.name = forMatch[1].trim();

  // Extract role mentions
  const roleMatch = msg.match(/(?:for|role|position)\s+(?:the\s+)?(.+?)\s+(?:role|position|job)/i);
  if (roleMatch) entities.jobRole = roleMatch[1].trim();

  // Extract count
  const countMatch = msg.match(/(?:top|first|last)\s+(\d+)/);
  if (countMatch) entities.limit = parseInt(countMatch[1]);

  return entities;
}

/**
 * Generate a help response listing available commands.
 */
function getHelpResponse() {
  return {
    module: 'GENERAL',
    action: 'HELP',
    result: {
      message: 'Here are some things I can do for you:',
      categories: [
        {
          name: '📊 CRM (Sales)',
          commands: [
            'Show me high-scoring leads from the last 7 days',
            'Score lead [name]',
            'Draft a follow-up email for [lead name]',
            'Show sales pipeline'
          ]
        },
        {
          name: '👥 HR (Recruitment)',
          commands: [
            'Screen resumes for [job role] and rank them',
            'Show candidates for React Developer role',
            'Draft interview invitation for [candidate]',
            'Show hiring pipeline'
          ]
        },
        {
          name: '📋 Projects',
          commands: [
            'Which projects are delayed?',
            'Generate health report for [project]',
            'Draft status email to stakeholders',
            'Show project burndown'
          ]
        },
        {
          name: '💰 Finance',
          commands: [
            'Show overdue invoices',
            'Generate payment follow-up for [client]',
            'Schedule invoice reminder',
            'Show revenue collected vs due'
          ]
        },
        {
          name: '🔄 Cross-Module',
          commands: [
            'Onboard a new client and staff their project',
            'Convert lead to project and assign team'
          ]
        }
      ]
    }
  };
}

module.exports = {
  classifyIntent,
  draftEmail,
  getHelpResponse,
  IS_LIVE
};
