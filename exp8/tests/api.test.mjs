// API tests — each test is named after the bug it guards against (see DEBUG_LOG.md).
// API_PATH=/api/v1/students runs them against the buggy first version; default is the fixed v2.
// Without BASE_URL the test starts its own server with an in-memory MongoDB (DEBUG_V1=true so both versions exist).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = process.env.API_PATH || '/api/students';
let base = process.env.BASE_URL; let child; let mongo;
const uid = Date.now().toString().slice(-3);

async function call(method, url = '', body) {
  const r = await fetch(base + API + url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, json, text, type: r.headers.get('content-type') || '' };
}
const mark = (subject, code, credits, internal, external) => ({ subject, code, credits, internal, external });
const student = (n, extra = {}) => ({ name: `Test Student ${n}`, rollNo: `23BCON${uid}${n}`, email: `t${uid}${n}@test.edu`, branch: 'CSE', semester: 5, marks: [mark('Operating Systems', 'CS501', 4, 27, 66), mark('Soft Skills', 'HS501', 1, 15, 30)], ...extra });
const created = [];

before(async () => {
  if (!base) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongo = await MongoMemoryServer.create();
    const port = await new Promise((r) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
    child = spawn(process.execPath, ['server.js'], { cwd: APP, env: { ...process.env, PORT: String(port), MONGODB_URI: mongo.getUri(), DEBUG_V1: 'true' }, stdio: 'ignore' });
    base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 120; i++) { try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }
  }
});
after(async () => { for (const id of created) await call('DELETE', `/${id}`); child?.kill(); await mongo?.stop(); });

test('happy path: list returns data + meta', async () => {
  const r = await call('GET', '?limit=5');
  assert.equal(r.status, 200); assert.ok(Array.isArray(r.json.data)); assert.ok(r.json.meta.total >= 1);
});

test('BUG 1: SGPA uses grade points × credits (not average marks ÷ 10)', async () => {
  // OS: 27+66 = 93 → O (10) × 4 credits; Soft Skills: 15+30 = 45 → C (5) × 1 credit → (40 + 5) / 5 = 9.00
  const r = await call('POST', '', student(1));
  assert.equal(r.status, 201); created.push(r.json._id);
  const s = await call('GET', `/${r.json._id}`);
  assert.equal(s.json.sgpa, 9);
});

test('BUG 2: malformed id returns 400 JSON (not a 500 crash)', async () => {
  const r = await call('GET', '/abc123');
  assert.equal(r.status, 400); assert.match(r.type, /json/); assert.doesNotMatch(r.text, /CastError|at .*\.js/);
});

test('BUG 3: duplicate roll number returns 409 with a clear message', async () => {
  const r = await call('POST', '', student(1, { email: `other${uid}@test.edu` }));
  assert.equal(r.status, 409); assert.match(r.json.error, /rollNo|roll/i);
});

test('BUG 4: special characters in search do not crash the server', async () => {
  const r = await call('GET', `?search=${encodeURIComponent('([')}`);
  assert.equal(r.status, 200);
});

test('BUG 5: GET /stats reaches the stats handler', async () => {
  const r = await call('GET', '/stats');
  assert.equal(r.status, 200); assert.ok(r.json.total >= 1); assert.ok(Array.isArray(r.json.byBranch));
});

test('BUG 6: limit is capped at 50', async () => {
  const r = await call('GET', '?limit=100000');
  assert.equal(r.status, 200); assert.ok(r.json.meta.limit <= 50, `limit was ${r.json.meta.limit}`); assert.ok(r.json.data.length <= 50);
});

test('BUG 7: page 1 starts with the first record', async () => {
  const six = await call('GET', '?limit=6&sort=name');
  const p1 = await call('GET', '?limit=3&page=1&sort=name');
  assert.deepEqual(p1.json.data.map((s) => s._id), six.json.data.slice(0, 3).map((s) => s._id));
});

test('BUG 8: PATCH validates marks (internal 45 > max 30 is rejected)', async () => {
  const id = created[0];
  const r = await call('PATCH', `/${id}`, { marks: [mark('Operating Systems', 'CS501', 4, 45, 66)] });
  assert.equal(r.status, 400);
});

test('delete returns 204 and the student is gone (404)', async () => {
  const c = await call('POST', '', student(2)); created.push(c.json._id);
  assert.equal((await call('DELETE', `/${c.json._id}`)).status, 204);
  assert.equal((await call('GET', `/${c.json._id}`)).status, 404);
});
