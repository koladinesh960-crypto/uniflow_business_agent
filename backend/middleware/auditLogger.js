/**
 * ============================================
 * Audit Logger Middleware & Utility
 * ============================================
 * Logs every significant action to the AuditLog table.
 * Provides both automatic middleware logging (for POST/PUT/DELETE)
 * and a manual createAuditLog() for programmatic logging.
 */

const prisma = require('../utils/prisma');
const logger = require('../utils/logger');

/**
 * Create an audit log entry in the database.
 * @param {Object} params
 * @param {string} params.userId - ID of the user performing the action
 * @param {string} params.userRole - Role of the user
 * @param {string} params.action - Action performed (e.g. "LEAD_CREATED", "RESUME_SCREENED")
 * @param {string} params.module - Module (CRM, HRMS, PMS, FINANCE, AUTH, SYSTEM)
 * @param {Object|string} params.details - Additional details (will be JSON-stringified)
 * @param {boolean} params.aiGenerated - Whether this action was AI-generated
 * @param {string} params.explainability - AI decision explanation
 * @param {string} params.ipAddress - Client IP address
 */
async function createAuditLog({
  userId = null,
  userRole = null,
  action,
  module,
  details = null,
  aiGenerated = false,
  explainability = null,
  ipAddress = null
}) {
  try {
    const detailsStr = typeof details === 'object' ? JSON.stringify(details) : details;

    await prisma.auditLog.create({
      data: {
        userId,
        userRole,
        action,
        module,
        details: detailsStr,
        aiGenerated,
        explainability,
        ipAddress,
        timestamp: new Date()
      }
    });

    logger.debug('Audit log created', { action, module, userId });
  } catch (err) {
    // Never let audit logging failure crash the app
    logger.error('Failed to create audit log', { error: err.message, action, module });
  }
}

/**
 * Express middleware that automatically logs mutating requests (POST, PUT, DELETE).
 * Attaches after auth middleware so req.user is available.
 */
function auditMiddleware(moduleName) {
  return async (req, res, next) => {
    // Only log mutating methods
    if (!['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
      return next();
    }

    // Store original res.json to intercept response
    const originalJson = res.json.bind(res);
    res.json = (data) => {
      // Log after response is sent
      const action = `${req.method}_${req.path.replace(/\//g, '_').toUpperCase()}`;
      createAuditLog({
        userId: req.user?.id,
        userRole: req.user?.role,
        action,
        module: moduleName,
        details: {
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          body: sanitizeBody(req.body)
        },
        ipAddress: req.ip
      });
      return originalJson(data);
    };

    next();
  };
}

/**
 * Remove sensitive fields from request body before logging
 */
function sanitizeBody(body) {
  if (!body) return null;
  const sanitized = { ...body };
  const sensitiveFields = ['password', 'token', 'secret', 'apiKey', 'creditCard'];
  sensitiveFields.forEach(field => {
    if (sanitized[field]) sanitized[field] = '[REDACTED]';
  });
  return sanitized;
}

module.exports = { createAuditLog, auditMiddleware };
