// End-to-end API tests for wDigAI (own in-memory MongoDB, test secret, random port, demo AI)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let mongo; let child; let base;
const month = new Date().toISOString().slice(0, 7);
const today = new Date().toISOString().slice(0, 10);
async function call(method, url, { body, token } = {}) {
  const h = {}; if (body) h['Content-Type'] = 'application/json'; if (token) h.Authorization = `Bearer ${token}`;
  const r = await fetch(base + url, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, json, text, headers: r.headers };
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  const port = await new Promise((r) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  const env = { ...process.env, PORT: String(port), MONGODB_URI: mongo.getUri(), JWT_SECRET: 'test-secret', NODE_ENV: 'test', SEED_DEMO: 'false' };
  delete env.GEMINI_API_KEY; delete env.OPENAI_API_KEY;
  child = spawn(process.execPath, ['server.js'], { cwd: APP, env, stdio: 'ignore' });
  base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 150)); }
});
after(async () => { child?.kill(); await mongo?.stop(); });

let daksh; let riya; let txId;

test('health shows the app, author and a connected database', async () => {
  const h = await call('GET', '/api/health');
  assert.equal(h.status, 200); assert.equal(h.json.db, 'connected'); assert.equal(h.json.author, 'Daksh Gautam');
});

test('register two users (role from the body is ignored)', async () => {
  const a = await call('POST', '/api/auth/register', { body: { name: 'Daksh Gautam', email: 'daksh@test.dev', password: 'Strong123', role: 'admin' } });
  assert.equal(a.status, 201); assert.equal(a.json.user.role, 'student');
  daksh = a.json.token;
  riya = (await call('POST', '/api/auth/register', { body: { name: 'Riya', email: 'riya@test.dev', password: 'Strong123' } })).json.token;
});

test('finance routes need a login', async () => {
  assert.equal((await call('GET', '/api/tx')).status, 401);
  assert.equal((await call('GET', '/api/summary', { token: 'not-a-jwt' })).status, 401);
});

test('add transactions with validation', async () => {
  const bad = await call('POST', '/api/tx', { token: daksh, body: { type: 'expense', amount: 0, category: 'Salary', date: today } });
  assert.equal(bad.status, 400); assert.ok(bad.json.details.amount && bad.json.details.category, 'amount and wrong category rejected');
  const inc = await call('POST', '/api/tx', { token: daksh, body: { type: 'income', amount: 10000, category: 'Pocket money', date: today } });
  assert.equal(inc.status, 201);
  const food = await call('POST', '/api/tx', { token: daksh, body: { type: 'expense', amount: 2500, category: 'Food', date: today, note: 'Swiggy' } });
  await call('POST', '/api/tx', { token: daksh, body: { type: 'expense', amount: 1500, category: 'Travel', date: today } });
  txId = food.json._id;
});

test('another user cannot see, edit or delete it (404)', async () => {
  assert.equal((await call('PUT', `/api/tx/${txId}`, { token: riya, body: { amount: 1 } })).status, 404);
  assert.equal((await call('DELETE', `/api/tx/${txId}`, { token: riya })).status, 404);
  assert.equal((await call('GET', `/api/tx?month=${month}`, { token: riya })).json.data.length, 0);
});

test('budgets upsert (one per category per month)', async () => {
  await call('PUT', '/api/budgets', { token: daksh, body: { month, category: 'Food', limit: 2000 } });
  const b = await call('PUT', '/api/budgets', { token: daksh, body: { month, category: 'Food', limit: 3000 } });
  assert.equal(b.status, 200); assert.equal(b.json.limit, 3000);
  assert.equal((await call('GET', `/api/budgets?month=${month}`, { token: daksh })).json.data.length, 1);
});

test('summary maths come from MongoDB aggregation', async () => {
  const s = (await call('GET', `/api/summary?month=${month}`, { token: daksh })).json;
  assert.equal(s.income, 10000); assert.equal(s.expense, 4000); assert.equal(s.balance, 6000); assert.equal(s.savingsRate, 60);
  assert.equal(s.byCategory[0].category, 'Food');
  assert.deepEqual(s.budgets.map((b) => [b.category, b.spent, b.pct]), [['Food', 2500, 83]]);
});

test('AI insight is generated (demo), saved, and only for the owner', async () => {
  const r = await call('POST', '/api/insights', { token: daksh, body: { month } });
  assert.equal(r.status, 201); assert.match(r.json.text, /Snapshot/); assert.equal(r.json.provider, 'demo');
  assert.equal((await call('GET', '/api/insights', { token: daksh })).json.data.length, 1);
  assert.equal((await call('GET', '/api/insights', { token: riya })).json.data.length, 0);
  assert.equal((await call('POST', '/api/insights', { token: riya, body: { month } })).status, 400, 'no transactions → 400');
});

test('edit then delete a transaction', async () => {
  const u = await call('PUT', `/api/tx/${txId}`, { token: daksh, body: { amount: 2600 } });
  assert.equal(u.json.amount, 2600);
  assert.equal((await call('DELETE', `/api/tx/${txId}`, { token: daksh })).status, 204);
});

test('security headers and SPA fallback', async () => {
  const r = await call('GET', '/insights');
  assert.equal(r.status, 200); assert.match(r.text, /wDigAI/);
  assert.ok(r.headers.get('content-security-policy')); assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal((await call('GET', '/api/nope')).status, 404);
});
