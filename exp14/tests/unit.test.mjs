// UNIT tests — models and middleware of HostelFix in isolation (no server, no database)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { APP_DIR } from '../lib/app-under-test.mjs';

process.env.JWT_SECRET = 'unit-test-secret';
const load = (p) => import(pathToFileURL(path.join(APP_DIR, p)).href);
const { default: User } = await load('models/User.js');
const { default: Complaint } = await load('models/Complaint.js');
const { requireRole, signToken } = await load('middleware/auth.js');
const jwt = (await import('jsonwebtoken')).default;

test('User.toSafeJSON never contains the password hash', () => {
  const u = new User({ name: 'Daksh Gautam', email: 'd@x.dev', passwordHash: '$2b$10$secret', room: 'B-112' });
  const safe = u.toSafeJSON();
  assert.equal(safe.passwordHash, undefined);
  assert.equal(safe.room, 'B-112');
});

test('Complaint validation: short title, unknown category and empty description fail', async () => {
  const c = new Complaint({ title: 'x', category: 'Party', description: '', room: 'B-112' });
  const err = c.validateSync();
  assert.ok(err.errors.title && err.errors.category && err.errors.description && err.errors.student);
});

test('requireRole("warden") answers 403 for a student', () => {
  let status = 0; const res = { status(s) { status = s; return this; }, json() { return this; } };
  let called = false;
  requireRole('warden')({ user: { role: 'student' } }, res, () => { called = true; });
  assert.equal(status, 403); assert.equal(called, false);
});

test('signToken puts only id, role and name in the payload, and expires in 1 hour', () => {
  const t = signToken({ _id: '6b0f00000000000000000001', role: 'student', name: 'Daksh' });
  const p = jwt.decode(t);
  assert.deepEqual(Object.keys(p).sort(), ['exp', 'iat', 'name', 'role', 'sub']);
  assert.equal(p.exp - p.iat, 3600);
});
