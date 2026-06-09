/**
 * ============================================
 * Resume Parser Service
 * ============================================
 * Parses PDF and DOCX resume files.
 * Extracts structured information: name, email, phone,
 * skills, experience, education, and raw text.
 */

const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

/**
 * Parse a resume file and extract structured data.
 * @param {string} filePath - Absolute path to the resume file
 * @param {string} mimeType - MIME type of the file
 * @returns {Object} { name, email, phone, skills, experience, education, rawText }
 */
async function parseResume(filePath, mimeType) {
  let rawText = '';

  try {
    if (mimeType === 'application/pdf' || filePath.endsWith('.pdf')) {
      rawText = await parsePDF(filePath);
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      filePath.endsWith('.docx')
    ) {
      rawText = await parseDOCX(filePath);
    } else if (filePath.endsWith('.txt')) {
      rawText = fs.readFileSync(filePath, 'utf-8');
    } else {
      throw new Error(`Unsupported file type: ${mimeType || path.extname(filePath)}`);
    }

    // Extract structured data from raw text
    const structured = extractStructuredData(rawText);
    logger.info('Resume parsed successfully', { name: structured.name, skills: structured.skills.length });

    return { ...structured, rawText };
  } catch (err) {
    logger.error('Resume parsing failed', { error: err.message, filePath });
    throw err;
  }
}

/**
 * Parse PDF file using pdf-parse
 */
async function parsePDF(filePath) {
  try {
    const pdfParse = require('pdf-parse');
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(buffer);
    return data.text;
  } catch (err) {
    logger.warn('PDF parsing failed, returning placeholder', { error: err.message });
    return 'Unable to parse PDF content';
  }
}

/**
 * Parse DOCX file using mammoth
 */
async function parseDOCX(filePath) {
  try {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  } catch (err) {
    logger.warn('DOCX parsing failed, returning placeholder', { error: err.message });
    return 'Unable to parse DOCX content';
  }
}

/**
 * Extract structured data from resume text using regex patterns.
 */
function extractStructuredData(text) {
  return {
    name: extractName(text),
    email: extractEmail(text),
    phone: extractPhone(text),
    skills: extractSkills(text),
    experience: extractExperience(text),
    education: extractEducation(text)
  };
}

function extractEmail(text) {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : '';
}

function extractPhone(text) {
  const match = text.match(/(?:\+91[\s-]?)?(?:\d[\s-]?){10}/);
  return match ? match[0].replace(/[\s-]/g, '') : '';
}

function extractName(text) {
  // Usually the first non-empty line is the name
  const lines = text.split('\n').filter(l => l.trim().length > 0);
  if (lines.length > 0) {
    const firstLine = lines[0].trim();
    // If it looks like a name (2-4 words, no special chars)
    if (/^[A-Za-z\s.]{2,50}$/.test(firstLine) && firstLine.split(/\s+/).length <= 5) {
      return firstLine;
    }
  }
  return 'Unknown';
}

function extractSkills(text) {
  const skillKeywords = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Go', 'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin',
    'React', 'Angular', 'Vue', 'Next.js', 'Node.js', 'Express', 'Django', 'Flask', 'FastAPI', 'Spring',
    'HTML', 'CSS', 'Tailwind', 'Bootstrap', 'SASS', 'LESS',
    'MongoDB', 'PostgreSQL', 'MySQL', 'Redis', 'Elasticsearch', 'SQLite', 'Firebase',
    'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Jenkins', 'CI/CD', 'Terraform',
    'Git', 'Linux', 'Agile', 'Scrum', 'REST', 'GraphQL', 'gRPC', 'Microservices',
    'Machine Learning', 'Deep Learning', 'NLP', 'TensorFlow', 'PyTorch',
    'Figma', 'Photoshop', 'UI/UX', 'Responsive Design',
    'Prisma', 'Sequelize', 'TypeORM', 'Mongoose'
  ];

  const found = [];
  const textLower = text.toLowerCase();
  skillKeywords.forEach(skill => {
    if (textLower.includes(skill.toLowerCase())) {
      found.push(skill);
    }
  });

  // Also look for a "Skills" section and extract comma/bullet-separated items
  const skillSectionMatch = text.match(/(?:skills|technical skills|technologies|tech stack)[:\s]*\n?([\s\S]*?)(?:\n\n|\n[A-Z])/i);
  if (skillSectionMatch) {
    const items = skillSectionMatch[1]
      .split(/[,•|\n]/)
      .map(s => s.trim())
      .filter(s => s.length > 1 && s.length < 30);
    items.forEach(item => {
      if (!found.some(f => f.toLowerCase() === item.toLowerCase())) {
        found.push(item);
      }
    });
  }

  return [...new Set(found)];
}

function extractExperience(text) {
  // Look for patterns like "5 years", "3+ years of experience"
  const match = text.match(/(\d+)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*(?:experience|exp)?/i);
  return match ? parseInt(match[1], 10) : 0;
}

function extractEducation(text) {
  const degrees = [
    'Ph.D', 'PhD', 'Doctorate',
    'M.Tech', 'MTech', 'M.S.', 'MS', 'M.Sc', 'MSc', 'MBA', 'MCA',
    'B.Tech', 'BTech', 'B.E.', 'BE', 'B.S.', 'BS', 'B.Sc', 'BSc', 'BCA', 'BBA',
    'Diploma', 'Certificate'
  ];

  for (const degree of degrees) {
    if (text.toLowerCase().includes(degree.toLowerCase())) {
      // Try to get the full line with the degree
      const lines = text.split('\n');
      const degreeLine = lines.find(l => l.toLowerCase().includes(degree.toLowerCase()));
      return degreeLine ? degreeLine.trim().substring(0, 100) : degree;
    }
  }

  return 'Not specified';
}

/**
 * Score a candidate against a job description.
 * @param {Object} candidate - Parsed candidate data
 * @param {string} jobDescription - Job description text
 * @param {string[]} requiredSkills - Required skills for the role
 * @returns {Object} { score, matchedSkills, explanation }
 */
function scoreCandidate(candidate, jobDescription, requiredSkills = []) {
  let score = 0;
  const matchedSkills = [];
  const factors = [];

  // Skill matching (0-50 points)
  if (requiredSkills.length > 0) {
    const candidateSkillsLower = (candidate.skills || []).map(s => s.toLowerCase());
    requiredSkills.forEach(skill => {
      if (candidateSkillsLower.includes(skill.toLowerCase())) {
        matchedSkills.push(skill);
      }
    });
    const skillScore = Math.round((matchedSkills.length / requiredSkills.length) * 50);
    score += skillScore;
    factors.push(`Skills: ${matchedSkills.length}/${requiredSkills.length} matched (${skillScore}/50)`);
  } else {
    score += 25; // Default if no required skills specified
    factors.push('Skills: No specific requirements to match');
  }

  // Experience (0-30 points)
  const exp = candidate.experience || 0;
  let expScore = 0;
  if (exp >= 5) expScore = 30;
  else if (exp >= 3) expScore = 25;
  else if (exp >= 2) expScore = 20;
  else if (exp >= 1) expScore = 15;
  else expScore = 5;
  score += expScore;
  factors.push(`Experience: ${exp} years (${expScore}/30)`);

  // Education (0-20 points)
  let eduScore = 10;
  const edu = (candidate.education || '').toLowerCase();
  if (edu.includes('phd') || edu.includes('doctorate')) eduScore = 20;
  else if (edu.includes('m.tech') || edu.includes('mtech') || edu.includes('ms') || edu.includes('mba')) eduScore = 18;
  else if (edu.includes('b.tech') || edu.includes('btech') || edu.includes('be') || edu.includes('bca')) eduScore = 15;
  else if (edu.includes('diploma')) eduScore = 10;
  score += eduScore;
  factors.push(`Education: ${candidate.education || 'Not specified'} (${eduScore}/20)`);

  const explanation = `Overall Match Score: ${score}/100\n\n${factors.join('\n')}`;

  return { score: Math.min(100, score), matchedSkills, explanation };
}

module.exports = { parseResume, scoreCandidate, extractStructuredData };
