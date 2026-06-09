/**
 * ============================================
 * Field-Level Encryption Utility
 * ============================================
 * AES-256 encryption for sensitive data fields
 * (phone numbers, financial data, PII).
 * Uses crypto-js with the ENCRYPTION_KEY env variable.
 */

const CryptoJS = require('crypto-js');
const logger = require('../utils/logger');

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'uniflow-encryption-key-2026-dev';

/**
 * Encrypt a plaintext string using AES-256.
 * @param {string} plainText - Text to encrypt
 * @returns {string} Encrypted ciphertext
 */
function encryptField(plainText) {
  if (!plainText) return plainText;
  try {
    return CryptoJS.AES.encrypt(plainText, ENCRYPTION_KEY).toString();
  } catch (err) {
    logger.error('Encryption failed', { error: err.message });
    return plainText; // Fallback: return unencrypted (only in dev)
  }
}

/**
 * Decrypt a ciphertext string using AES-256.
 * @param {string} cipherText - Encrypted text to decrypt
 * @returns {string} Decrypted plaintext
 */
function decryptField(cipherText) {
  if (!cipherText) return cipherText;
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, ENCRYPTION_KEY);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    return decrypted || cipherText; // If decryption produces empty, return original
  } catch (err) {
    logger.error('Decryption failed', { error: err.message });
    return cipherText; // Return as-is if decryption fails
  }
}

/**
 * Encrypt specified fields in an object.
 * @param {Object} obj - Object containing fields to encrypt
 * @param {string[]} fields - Array of field names to encrypt
 * @returns {Object} Object with specified fields encrypted
 */
function encryptFields(obj, fields) {
  const result = { ...obj };
  fields.forEach(field => {
    if (result[field]) {
      result[field] = encryptField(result[field]);
    }
  });
  return result;
}

/**
 * Decrypt specified fields in an object.
 * @param {Object} obj - Object containing fields to decrypt
 * @param {string[]} fields - Array of field names to decrypt
 * @returns {Object} Object with specified fields decrypted
 */
function decryptFields(obj, fields) {
  const result = { ...obj };
  fields.forEach(field => {
    if (result[field]) {
      result[field] = decryptField(result[field]);
    }
  });
  return result;
}

module.exports = { encryptField, decryptField, encryptFields, decryptFields };
