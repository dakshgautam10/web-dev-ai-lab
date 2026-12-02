// SECURITY tests — each one is a real attack against the running HostelFix (OWASP Top 10 categories)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { startApp, call, DEMO, TEST_SECRET, APP_DIR } from '../lib/app-under-test.mjs';

let app; let student; let studentId; let warden; let riyaComplaint;
before(async () => {
  app = await startApp();
  const r = await call(app.base, 'POST', '/api/auth/login', { body: DEMO.student });
  student = r.json.token; studentId = r.json.user.id;
  warden = (await call(app.base, 'POST', '/api/auth/login', { body: DEMO.warden })).json.token;
  const riya = (await call(app.base, 'POST', '/api/auth/login', { body: DEMO.student2 })).json.token;
  riyaComplaint = (await call(app.base, 'GET', '/api/complaints', { token: riya })).json.data[0]._id;
});
after(async () => app?.stop());

// ---- A03 Injection ----
test('[A03] NoSQL operator injection in login is rejected', async () => {
  const r = await call(app.base, 'POST', '/api/auth/login', { body: { email: { $ne: null }, password: { $ne: null } } });
  assert.notEqual(r.status, 200); assert.ok(!r.json?.token);
});

test('[A03] a 15 000-character crafted email is answered quickly (no regex backtracking)', async () => {
  const evil = 'a@' + 'a.'.repeat(7500) + '!';
  const r = await call(app.base, 'POST', '/api/auth/register', { body: { name: 'Evil', email: evil, password: 'Strong123', room: 'A-101' } });
  assert.equal(r.status, 400);
  assert.ok(r.ms < 300, `server took ${Math.round(r.ms)} ms — the email regex blocks the event loop`);
});

test('[A03] stored XSS: complaint text is rendered with escaping in the UI', () => {
  const js = fs.readFileSync(path.join(APP_DIR, 'public', 'app.js'), 'utf8');
  assert.match(js, /esc\(c\.title\)/); assert.match(js, /esc\(c\.description\)/);
});

// ---- A07 Identification & authentication failures ----
test('[A07] JWT with "alg: none" is rejected', async () => {
  const p = Buffer.from(JSON.stringify({ sub: studentId, role: 'warden' })).toString('base64url');
  assert.equal((await call(app.base, 'GET', '/api/auth/me', { token: `eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.${p}.` })).status, 401);
});

test('[A07] JWT signed with a guessed secret is rejected', async () => {
  const forged = jwt.sign({ sub: studentId, role: 'warden' }, 'guessed-secret', { expiresIn: '1h' });
  assert.equal((await call(app.base, 'GET', '/api/complaints/students', { token: forged })).status, 401);
});

test('[A07] expired JWT is rejected with a clear message', async () => {
  const old = jwt.sign({ sub: studentId, role: 'student', exp: Math.floor(Date.now() / 1000) - 60 }, TEST_SECRET);
  const r = await call(app.base, 'GET', '/api/auth/me', { token: old });
  assert.equal(r.status, 401); assert.match(r.json.error, /expired/i);
});

test('[A07] login does not reveal whether an email exists (same message AND similar time)', async () => {
  const known = []; const unknown = [];
  for (let i = 0; i < 4; i++) {
    known.push(await call(app.base, 'POST', '/api/auth/login', { body: { email: 'riya@hostelfix.test', password: `Wrong${i}abcd` } }));
    unknown.push(await call(app.base, 'POST', '/api/auth/login', { body: { email: `nobody${i}@example.com`, password: 'Wrong1234' } }));
  }
  assert.equal(known[0].json.error, unknown[0].json.error);
  const avg = (a) => a.reduce((s, r) => s + r.ms, 0) / a.length;
  const k = avg(known); const u = avg(unknown);
  assert.ok(u > k * 0.5, `unknown email answered in ${u.toFixed(1)} ms vs known ${k.toFixed(1)} ms — the timing reveals which accounts exist`);
});

test('[A07] brute force: the 6th wrong password for one account is blocked (429)', async () => {
  let last;
  for (let i = 0; i < 6; i++) last = await call(app.base, 'POST', '/api/auth/login', { body: { email: 'locktest@example.com', password: 'Nope12345' } });
  assert.equal(last.status, 429);
});

// ---- A04 Insecure design ----
test('[A04] registration is rate-limited (no mass account creation)', async () => {
  let blocked = false;
  for (let i = 0; i < 25 && !blocked; i++) {
    const r = await call(app.base, 'POST', '/api/auth/register', { body: { name: 'Bot', email: `bot${i}.${Date.now()}@example.com`, password: 'Strong123', room: 'A-101' } });
    if (r.status === 429) blocked = true;
  }
  assert.ok(blocked, '25 sign-ups in a row were all accepted');
});

// ---- A01 Broken access control ----
test('[A01] a new user cannot make themself warden (mass assignment)', async () => {
  const r = await call(app.base, 'POST', '/api/auth/register', { body: { name: 'Sneaky', email: `sneaky.${Date.now()}@example.com`, password: 'Strong123', room: 'A-102', role: 'warden' } });
  assert.ok([201, 429].includes(r.status));
  if (r.status === 201) assert.equal(r.json.user.role, 'student');
});

test('[A01] a student cannot change a complaint status (403)', async () => {
  assert.equal((await call(app.base, 'PATCH', `/api/complaints/${riyaComplaint}/status`, { token: student, body: { status: 'resolved' } })).status, 403);
});

test('[A01] a student cannot delete another student\'s complaint (403)', async () => {
  assert.equal((await call(app.base, 'DELETE', `/api/complaints/${riyaComplaint}`, { token: student })).status, 403);
});

// ---- A02 Cryptographic failures ----
test('[A02] password hashes are never returned (students list)', async () => {
  const r = await call(app.base, 'GET', '/api/complaints/students', { token: warden });
  assert.doesNotMatch(r.text, /passwordHash|\$2[aby]\$/);
});

// ---- A05 Security misconfiguration ----
test('[A05] security headers: CSP, nosniff, frame protection, referrer policy', async () => {
  const h = (await call(app.base, 'GET', '/')).headers;
  assert.ok(h.get('content-security-policy'), 'Content-Security-Policy header is missing');
  assert.equal(h.get('x-content-type-options'), 'nosniff');
  assert.equal(h.get('x-frame-options'), 'DENY');
  assert.ok(h.get('referrer-policy'), 'Referrer-Policy header is missing');
  assert.equal(h.get('x-powered-by'), null);
});

test('[A05] broken JSON gets a clean 400, no stack trace', async () => {
  const r = await call(app.base, 'POST', '/api/auth/login', { raw: '{"email": ' });
  assert.equal(r.status, 400); assert.doesNotMatch(r.text, /at .*\.js|SyntaxError/);
});

test('[A05] an oversized body (150 KB) gets 413, not a 500', async () => {
  const r = await call(app.base, 'POST', '/api/auth/login', { body: { email: 'x@y.z', password: 'p'.repeat(150_000) } });
  assert.equal(r.status, 413);
});
