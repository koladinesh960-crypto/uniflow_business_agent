const { parseEnv } = require('node:util');
const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');

// Read only the public API base for the client bundle.
const envPath = resolve(__dirname, '../.env');
const config = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {};

/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || config.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'
  }
};
