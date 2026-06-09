/**
 * ============================================
 * Role-Based Access Control (RBAC) Middleware
 * ============================================
 * Factory function that returns middleware checking if the
 * authenticated user's role is among the allowed roles.
 *
 * Usage:  router.get('/admin-only', authorize('ADMIN'), handler)
 *         router.get('/managers',   authorize('ADMIN', 'MANAGER'), handler)
 */

const logger = require('../utils/logger');

/**
 * Creates RBAC middleware that restricts access to specified roles.
 * @param  {...string} allowedRoles - Roles permitted to access the route (e.g. 'ADMIN', 'MANAGER')
 * @returns {Function} Express middleware
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    // req.user is set by authenticateToken middleware
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const userRole = req.user.role;

    if (!allowedRoles.includes(userRole)) {
      logger.warn('RBAC: Access denied', {
        userId: req.user.id,
        userRole,
        requiredRoles: allowedRoles,
        path: req.originalUrl,
        method: req.method
      });

      return res.status(403).json({
        error: 'Forbidden. You do not have permission to perform this action.',
        requiredRoles: allowedRoles,
        yourRole: userRole
      });
    }

    next();
  };
}

module.exports = { authorize };
