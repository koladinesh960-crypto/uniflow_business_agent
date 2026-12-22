'use strict';

// Run from the repository root or backend. Only create a local config on first use.
const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const backend = path.resolve(__dirname, '..');
const envFile = path.resolve(backend, '../.env');
if (!fs.existsSync(envFile)) {
  const config = fs.readFileSync(envFile + '.example', 'utf8')
    .replace(/^(JWT_SECRET|ENCRYPTION_KEY)=""$/gm,
      (_, name) => name + '="' + randomBytes(32).toString('hex') + '"');
  fs.writeFileSync(envFile, config, { flag: 'wx', mode: 0o600 });
  console.log('Created local .env');
}
require('dotenv').config({ path: envFile });
const url = process.env.DATABASE_URL || '';
let schema = path.join(__dirname, 'schema.prisma');
if (/^postgres(ql)?:\/\//.test(url)) {
  // Keep one editable model definition for both providers.
  const source = fs.readFileSync(schema, 'utf8');
  schema = path.join(__dirname, 'schema.postgres.prisma');
  fs.writeFileSync(schema, source.replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"'));
} else if (url.startsWith('file:')) {
  // Ensure a first run works on filesystems where Prisma cannot create a missing file.
  const filename = url.slice('file:'.length).split('?')[0];
  if (!filename || filename === ':memory:') throw new Error('Use a file-backed SQLite database.');
  const file = path.resolve(__dirname, filename);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.closeSync(fs.openSync(file, 'a', 0o600));
} else {
  throw new Error('Set DATABASE_URL in the root .env to a SQLite file or PostgreSQL URL.');
}
const run = (...args) => execFileSync(process.execPath, args, { cwd: backend, stdio: 'inherit' });
run(require.resolve('prisma'), 'db', 'push', '--schema', schema);
run(path.join(__dirname, 'seed.js'));
