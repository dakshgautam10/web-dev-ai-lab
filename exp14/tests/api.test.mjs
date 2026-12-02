// API tests — every HostelFix route, both roles, against the real running server
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, call, DEMO } from '../lib/app-under-test.mjs';

let app; let student; let warden; let riya; let newId;
before(async () => {
  app = await startApp();
  student = (await call(app.base, 'POST', '/api/auth/login', { body: DEMO.student })).json.token;
  warden = (await call(app.base, 'POST', '/api/auth/login', { body: DEMO.warden })).json.token;
  riya = (await call(app.base, 'POST', '/api/auth/login', { body: DEMO.student2 })).json.token;
});
after(async () => app?.stop());

test('GET /api/health → 200 with the database connected', async () => {
  const r = await call(app.base, 'GET', '/api/health');
  assert.equal(r.status, 200); assert.equal(r.json.db, 'connected');
});

test('register: 201 for a new student, 409 for a duplicate email, 400 for a bad room', async () => {
  const body = { name: 'New Student', email: `new.${Date.now()}@example.com`, password: 'Strong123', room: 'A-101' };
  assert.equal((await call(app.base, 'POST', '/api/auth/register', { body })).status, 201);
  assert.equal((await call(app.base, 'POST', '/api/auth/register', { body })).status, 409);
  const bad = await call(app.base, 'POST', '/api/auth/register', { body: { ...body, email: `x.${Date.now()}@example.com`, room: 'Z-1' } });
  assert.equal(bad.status, 400); assert.ok(bad.json.details.room);
});

test('login: 200 with a token for the right password, 401 for a wrong one', async () => {
  const ok = await call(app.base, 'POST', '/api/auth/login', { body: DEMO.student });
  assert.equal(ok.status, 200); assert.ok(ok.json.token);
  assert.equal((await call(app.base, 'POST', '/api/auth/login', { body: { ...DEMO.student, password: 'Wrong1234' } })).status, 401);
});

test('GET /api/auth/me returns the logged-in student', async () => {
  const r = await call(app.base, 'GET', '/api/auth/me', { token: student });
  assert.equal(r.json.user.name, 'Daksh Gautam'); assert.equal(r.json.user.role, 'student');
});

test('a student raises a complaint (201) with their own room filled in', async () => {
  const r = await call(app.base, 'POST', '/api/complaints', { token: student, body: { title: 'Lights flicker', category: 'Electrical', description: 'Tube light keeps flickering at night.', priority: 'low' } });
  assert.equal(r.status, 201); assert.equal(r.json.room, 'B-112');
  newId = r.json._id;
});

test('a student sees only their own complaints; the warden sees all', async () => {
  const mine = (await call(app.base, 'GET', '/api/complaints', { token: student })).json.data;
  const all = (await call(app.base, 'GET', '/api/complaints', { token: warden })).json.data;
  assert.ok(mine.every((c) => c.student.name === 'Daksh Gautam'));
  assert.ok(all.length > mine.length);
});

test('the warden updates status (200) and the history grows', async () => {
  const r = await call(app.base, 'PATCH', `/api/complaints/${newId}/status`, { token: warden, body: { status: 'in-progress', note: 'Electrician informed' } });
  assert.equal(r.status, 200); assert.equal(r.json.history.length, 2);
});

test('warden-only routes: stats and students list', async () => {
  assert.equal((await call(app.base, 'GET', '/api/complaints/stats', { token: warden })).status, 200);
  const s = await call(app.base, 'GET', '/api/complaints/students', { token: warden });
  assert.ok(s.json.data.some((u) => u.name === 'Daksh Gautam'));
});

test('delete rules: another student → 403, warden → 204, then 404', async () => {
  assert.equal((await call(app.base, 'DELETE', `/api/complaints/${newId}`, { token: riya })).status, 403);
  assert.equal((await call(app.base, 'DELETE', `/api/complaints/${newId}`, { token: warden })).status, 204);
  assert.equal((await call(app.base, 'DELETE', `/api/complaints/${newId}`, { token: warden })).status, 404);
});
