/**
 * ============================================
 * Auth Routes – Login, Register, Profile
 * ============================================
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const prisma = require('../utils/prisma');
const { authenticateToken, generateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { createAuditLog } = require('../middleware/auditLogger');
const logger = require('../utils/logger');

/**
 * POST /api/auth/login
 * Authenticate user and return JWT token
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = generateToken(user);

    // Audit log
    await createAuditLog({
      userId: user.id,
      userRole: user.role,
      action: 'USER_LOGIN',
      module: 'AUTH',
      details: { email: user.email },
      ipAddress: req.ip
    });

    logger.info('User logged in', { userId: user.id, role: user.role });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
        avatar: user.avatar
      }
    });
  } catch (err) {
    logger.error('Login error', { error: err.message });
    res.status(500).json({ error: 'Login failed.' });
  }
});

/**
 * POST /api/auth/register
 * Create a new user (admin only)
 */
router.post('/register', authenticateToken, authorize('ADMIN'), async (req, res) => {
  try {
    const { email, password, name, role, department } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required.' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'User with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role: role || 'EMPLOYEE',
        department: department || null
      }
    });

    await createAuditLog({
      userId: req.user.id,
      userRole: req.user.role,
      action: 'USER_CREATED',
      module: 'AUTH',
      details: { newUserId: user.id, newUserEmail: email, newUserRole: role },
      ipAddress: req.ip
    });

    res.status(201).json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role, department: user.department }
    });
  } catch (err) {
    logger.error('Registration error', { error: err.message });
    res.status(500).json({ error: 'Registration failed.' });
  }
});

/**
 * GET /api/auth/me
 * Get current user profile from token
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, name: true, role: true, department: true, avatar: true, isActive: true, createdAt: true }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ user });
  } catch (err) {
    logger.error('Profile fetch error', { error: err.message });
    res.status(500).json({ error: 'Failed to fetch profile.' });
  }
});

/**
 * GET /api/auth/users
 * List all users (admin and manager only)
 */
router.get('/users', authenticateToken, authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, department: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ users });
  } catch (err) {
    logger.error('Users list error', { error: err.message });
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

module.exports = router;
