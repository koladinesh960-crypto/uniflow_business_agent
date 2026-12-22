'use strict';

// Run after npm run setup on a dedicated demo database.
// Signing in and listing leads create normal audit entries.
const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../app');
const prisma = require('../utils/prisma');

let server, base;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port + '/api';
});
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await prisma.$disconnect();
});

const post = (url, data, token) => fetch(base + url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: 'Bearer ' + token } : {})
  },
  body: JSON.stringify(data)
});

test('health endpoint returns a timestamp and version', async () => {
  const res = await fetch(base + '/health');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.ok(Number.isFinite(Date.parse(body.timestamp)));
  assert.ok(body.version);
});

test('the dashboard requires sign-in', async () => {
  const res = await fetch(base + '/analytics/dashboard');
  assert.equal(res.status, 401);
});

test('a demo user can open the dashboard and list ranked leads', async () => {
  const login = await post('/auth/login', { email: 'admin@uniflow.com', password: 'admin123' });
  assert.equal(login.status, 200, 'Run npm run setup on an empty demo database first');
  const { token } = await login.json();
  assert.ok(token);

  const dashboard = await fetch(base + '/analytics/dashboard', {
    headers: { Authorization: 'Bearer ' + token }
  });
  assert.equal(dashboard.status, 200);
  assert.ok((await dashboard.json()).summary.totalLeads > 0);

  const command = await post('/agent/command', { message: 'Show me high-scoring leads' }, token);
  assert.equal(command.status, 200);
  const { result, intent } = await command.json();
  assert.equal(intent.action, 'LIST_LEADS');
  assert.ok(result.data.length > 0);
  const scores = result.data.map(lead => lead.score);
  assert.ok(scores.every(score => score >= 80));
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});
