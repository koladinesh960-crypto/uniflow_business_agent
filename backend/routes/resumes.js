/**
 * ============================================
 * Resume / Candidate Routes – HRMS Module
 * ============================================
 * Upload resumes, parse, screen candidates, and draft interview emails.
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const prisma = require('../utils/prisma');
const { authenticateToken } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { createAuditLog } = require('../middleware/auditLogger');
const { parseResume, scoreCandidate } = require('../services/resumeParser');
const { draftEmail } = require('../services/aiService');
const logger = require('../utils/logger');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '..', 'uploads', 'resumes');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.docx', '.doc', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${ext}. Allowed: ${allowed.join(', ')}`));
    }
  }
});

router.use(authenticateToken);

/**
 * POST /api/resumes/upload
 * Upload and parse a resume file
 */
router.post('/upload', authorize('ADMIN', 'MANAGER'), upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const filePath = req.file.path;
    const mimeType = req.file.mimetype;
    const { jobRole } = req.body;

    // Parse the resume
    const parsed = await parseResume(filePath, mimeType);

    // Create candidate record
    const candidate = await prisma.candidate.create({
      data: {
        name: parsed.name || req.body.name || 'Unknown',
        email: parsed.email || req.body.email || '',
        phone: parsed.phone || null,
        skills: JSON.stringify(parsed.skills || []),
        experience: parsed.experience || 0,
        education: parsed.education || 'Not specified',
        resumeUrl: `/uploads/resumes/${req.file.filename}`,
        resumeText: parsed.rawText.substring(0, 5000), // Store first 5000 chars
        jobRole: jobRole || null,
        status: 'NEW'
      }
    });

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role,
      action: 'RESUME_UPLOADED', module: 'HRMS',
      details: { candidateId: candidate.id, fileName: req.file.originalname, skillsFound: parsed.skills.length },
      ipAddress: req.ip
    });

    res.status(201).json({ candidate, parsed: { name: parsed.name, email: parsed.email, skills: parsed.skills, experience: parsed.experience, education: parsed.education } });
  } catch (err) {
    logger.error('Resume upload failed', { error: err.message });
    res.status(500).json({ error: 'Failed to upload and parse resume.' });
  }
});

/**
 * POST /api/resumes/screen
 * Screen and rank candidates against a job description
 */
router.post('/screen', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const { jobRole, jobDescription, candidateIds, requiredSkills } = req.body;

    if (!jobRole) {
      return res.status(400).json({ error: 'Job role is required.' });
    }

    // Fetch candidates
    const where = { status: { not: 'REJECTED' } };
    if (candidateIds && candidateIds.length > 0) {
      where.id = { in: candidateIds };
    }
    if (jobRole) {
      where.OR = [{ jobRole }, { jobRole: null }];
    }

    const candidates = await prisma.candidate.findMany({ where });

    if (candidates.length === 0) {
      return res.status(404).json({ error: 'No candidates found for screening.' });
    }

    // Parse required skills from job description or provided list
    const skills = requiredSkills || extractSkillsFromDescription(jobDescription || jobRole);

    // Score each candidate
    const ranked = candidates.map(candidate => {
      const candidateSkills = typeof candidate.skills === 'string' ? JSON.parse(candidate.skills) : candidate.skills;
      const result = scoreCandidate({ ...candidate, skills: candidateSkills }, jobDescription || '', skills);
      return {
        ...candidate,
        skills: candidateSkills,
        aiScore: result.score,
        matchedSkills: result.matchedSkills,
        scoreExplanation: result.explanation
      };
    });

    // Sort by score descending
    ranked.sort((a, b) => b.aiScore - a.aiScore);

    // Update scores in database
    for (const candidate of ranked) {
      await prisma.candidate.update({
        where: { id: candidate.id },
        data: { score: candidate.aiScore, status: candidate.aiScore >= 60 ? 'SHORTLISTED' : 'SCREENING', jobRole }
      });
    }

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role,
      action: 'RESUMES_SCREENED', module: 'HRMS',
      details: { jobRole, candidatesScreened: ranked.length, topCandidate: ranked[0]?.name },
      aiGenerated: true,
      explainability: `Screened ${ranked.length} candidates for ${jobRole}. Top match: ${ranked[0]?.name} (${ranked[0]?.aiScore}/100). Skills matched against: ${skills.join(', ')}`,
      ipAddress: req.ip
    });

    res.json({ ranked: ranked.map(c => ({ id: c.id, name: c.name, email: c.email, score: c.aiScore, matchedSkills: c.matchedSkills, explanation: c.scoreExplanation, experience: c.experience, education: c.education, skills: c.skills, status: c.status })), jobRole, totalScreened: ranked.length });
  } catch (err) {
    logger.error('Resume screening failed', { error: err.message });
    res.status(500).json({ error: 'Failed to screen resumes.' });
  }
});

/**
 * GET /api/resumes/candidates
 * List candidates with filters
 */
router.get('/candidates', async (req, res) => {
  try {
    const { status, jobRole, minScore, page = 1, limit = 20 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (jobRole) where.jobRole = { contains: jobRole };
    if (minScore) where.score = { gte: parseInt(minScore) };

    const [candidates, total] = await Promise.all([
      prisma.candidate.findMany({ where, skip: (parseInt(page) - 1) * parseInt(limit), take: parseInt(limit), orderBy: { score: 'desc' } }),
      prisma.candidate.count({ where })
    ]);

    // Parse skills JSON for each candidate
    const parsed = candidates.map(c => ({
      ...c,
      skills: typeof c.skills === 'string' ? JSON.parse(c.skills) : (c.skills || [])
    }));

    res.json({ candidates: parsed, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch candidates.' });
  }
});

/**
 * GET /api/resumes/candidates/:id
 */
router.get('/candidates/:id', async (req, res) => {
  try {
    const candidate = await prisma.candidate.findUnique({ where: { id: req.params.id } });
    if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });
    candidate.skills = typeof candidate.skills === 'string' ? JSON.parse(candidate.skills) : (candidate.skills || []);
    res.json({ candidate });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch candidate.' });
  }
});

/**
 * PUT /api/resumes/candidates/:id
 */
router.put('/candidates/:id', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const candidate = await prisma.candidate.update({ where: { id: req.params.id }, data: req.body });
    await createAuditLog({ userId: req.user.id, userRole: req.user.role, action: 'CANDIDATE_UPDATED', module: 'HRMS', details: { candidateId: candidate.id, updates: Object.keys(req.body) }, ipAddress: req.ip });
    res.json({ candidate });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update candidate.' });
  }
});

/**
 * POST /api/resumes/candidates/:id/invite
 * Draft an interview invitation email
 */
router.post('/candidates/:id/invite', authorize('ADMIN', 'MANAGER'), async (req, res) => {
  try {
    const candidate = await prisma.candidate.findUnique({ where: { id: req.params.id } });
    if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });

    const { interviewDate, interviewTime } = req.body;
    const emailContent = draftEmail({
      type: 'INTERVIEW_INVITE',
      data: { candidateName: candidate.name, jobRole: candidate.jobRole, interviewDate, interviewTime }
    });

    const draft = await prisma.emailDraft.create({
      data: { toAddress: candidate.email, subject: emailContent.subject, body: emailContent.body, module: 'HRMS', relatedId: candidate.id, createdByUserId: req.user.id }
    });

    await prisma.candidate.update({ where: { id: candidate.id }, data: { status: 'INTERVIEW' } });

    await createAuditLog({
      userId: req.user.id, userRole: req.user.role, action: 'INTERVIEW_INVITE_DRAFTED', module: 'HRMS',
      details: { candidateId: candidate.id, draftId: draft.id },
      aiGenerated: true, explainability: `Interview invitation drafted for ${candidate.name} for the ${candidate.jobRole} role`,
      ipAddress: req.ip
    });

    res.json({ draft, emailContent });
  } catch (err) {
    res.status(500).json({ error: 'Failed to draft interview invite.' });
  }
});

// Helper: extract skill keywords from a job description
function extractSkillsFromDescription(text) {
  const commonSkills = ['React', 'Node.js', 'JavaScript', 'TypeScript', 'Python', 'Java', 'SQL', 'AWS', 'Docker', 'Kubernetes', 'MongoDB', 'PostgreSQL', 'Git', 'REST', 'GraphQL', 'CSS', 'HTML', 'Next.js', 'Express', 'Django', 'Flask', 'Angular', 'Vue', 'Redis', 'Linux', 'CI/CD', 'Agile'];
  const lower = text.toLowerCase();
  return commonSkills.filter(s => lower.includes(s.toLowerCase()));
}

module.exports = router;
