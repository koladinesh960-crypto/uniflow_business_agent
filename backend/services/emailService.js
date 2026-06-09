/**
 * ============================================
 * Email Service
 * ============================================
 * Handles email sending via Nodemailer.
 * Uses Ethereal (free test SMTP) in development mode.
 * Logs all sent emails with preview URLs.
 */

const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

let transporter = null;
let testAccount = null;

/**
 * Initialize the email transporter.
 * In dev mode, creates an Ethereal test account automatically.
 */
async function initTransporter() {
  if (transporter) return transporter;

  try {
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      // Use configured SMTP credentials
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.ethereal.email',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: false,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });
      logger.info('Email transporter initialized with configured SMTP');
    } else {
      // Create Ethereal test account for demo
      testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      logger.info('Email transporter initialized with Ethereal test account', {
        user: testAccount.user
      });
    }
  } catch (err) {
    logger.error('Failed to initialize email transporter', { error: err.message });
    // Create a mock transporter that just logs
    transporter = {
      sendMail: async (options) => {
        logger.info('MOCK EMAIL SENT', options);
        return { messageId: `mock-${Date.now()}` };
      }
    };
  }

  return transporter;
}

/**
 * Send an email.
 * @param {Object} options
 * @param {string} options.to - Recipient email
 * @param {string} options.cc - CC recipients (optional)
 * @param {string} options.subject - Email subject
 * @param {string} options.body - Email body (HTML supported)
 * @param {string} options.from - Sender (optional, defaults to UniFlow)
 * @returns {Object} { success, messageId, previewUrl }
 */
async function sendEmail({ to, cc, subject, body, from }) {
  try {
    const transport = await initTransporter();

    const mailOptions = {
      from: from || '"UniFlow Agent" <agent@uniflow.ai>',
      to,
      cc: cc || undefined,
      subject,
      html: body,
      text: body.replace(/<[^>]*>/g, '') // Strip HTML for plain text version
    };

    const info = await transport.sendMail(mailOptions);

    // Get preview URL for Ethereal emails
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;

    logger.info('Email sent successfully', {
      messageId: info.messageId,
      to,
      subject,
      previewUrl
    });

    return {
      success: true,
      messageId: info.messageId,
      previewUrl
    };
  } catch (err) {
    logger.error('Failed to send email', { error: err.message, to, subject });
    return {
      success: false,
      error: err.message,
      messageId: null,
      previewUrl: null
    };
  }
}

module.exports = { sendEmail, initTransporter };
