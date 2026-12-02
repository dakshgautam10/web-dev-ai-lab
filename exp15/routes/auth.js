// /api/auth — register, login, current user
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken, requireAuth, TOKEN_TTL } from '../middleware/auth.js';

const router = Router();
const BCRYPT_ROUNDS = 10;
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL = 254;   // [Exp14 FIX 1] RFC 5321 limit — checked BEFORE the regex
const MAX_NAME = 60;

// [Exp14 FIX 2] a real bcrypt hash used when the email does not exist, so a wrong email
// takes as long as a wrong password and response time does not reveal which accounts exist
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-real-password', BCRYPT_ROUNDS);

// ---- simple in-memory brute-force protection for login ----
const failed = new Map(); // key: ip|email → { count, until }
const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;
// [Exp14 FIX 8] forget old entries so the map cannot grow forever
setInterval(() => { const now = Date.now(); for (const [k, f] of failed) if (!f.until || f.until < now) failed.delete(k); }, 10 * 60 * 1000).unref();

// [Exp14 FIX 3] registration limit: 10 new accounts per IP per 15 minutes
const signups = new Map();
function registerLimit(req, res, next) {
  const now = Date.now();
  const list = (signups.get(req.ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (list.length >= 10) return res.status(429).json({ error: 'Too many accounts created from this network — try again later.' });
  list.push(now);
  signups.set(req.ip, list);
  next();
}
function isLocked(key) {
  const f = failed.get(key);
  if (f && f.until > Date.now()) return Math.ceil((f.until - Date.now()) / 1000);
  if (f && f.until && f.until <= Date.now()) failed.delete(key);
  return 0;
}
function recordFail(key) {
  const f = failed.get(key) || { count: 0, until: 0 };
  f.count += 1;
  if (f.count >= MAX_FAILS) { f.until = Date.now() + LOCK_MS; f.count = 0; }
  failed.set(key, f);
}

function validateRegister({ name = '', email = '', password = '' }) {
  const details = {};
  const n = String(name).trim();
  if (n.length < 2) details.name = 'Name must be at least 2 characters';
  else if (n.length > MAX_NAME) details.name = `Name can be at most ${MAX_NAME} characters`;
  const e = String(email).trim();
  if (e.length > MAX_EMAIL || !EMAIL_RX.test(e)) details.email = 'Enter a valid email address';
  const p = String(password);
  if (p.length < 8) details.password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) details.password = 'Password needs at least one letter and one number';
  else if (p.length > 72) details.password = 'Password can be at most 72 characters';
  return details;
}

// POST /api/auth/register
router.post('/register', registerLimit, async (req, res) => {
  const details = validateRegister(req.body || {});
  if (Object.keys(details).length) return res.status(400).json({ error: 'Validation failed', details });

  const { name, email, password } = req.body;
  if (await User.exists({ email: email.trim().toLowerCase() })) {
    return res.status(409).json({ error: 'An account with this email already exists', details: { email: 'Email already registered' } });
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // role is never taken from the request — every new account is a student
  const user = await User.create({ name, email, passwordHash, role: 'student', lastLoginAt: new Date() });
  res.status(201).json({ user: user.toSafeJSON(), token: signToken(user), expiresIn: TOKEN_TTL });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required', details: { ...(email ? {} : { email: 'Email is required' }), ...(password ? {} : { password: 'Password is required' }) } });
  }
  const key = `${req.ip}|${email}`;
  const wait = isLocked(key);
  if (wait) return res.status(429).json({ error: `Too many failed attempts. Try again in ${wait} s.` });

  const user = email.length <= MAX_EMAIL ? await User.findOne({ email }).select('+passwordHash') : null;
  // always run ONE bcrypt comparison (real hash or dummy) → same timing for both failure cases
  const matches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  const ok = Boolean(user) && matches;
  if (!ok) {
    recordFail(key);
    return res.status(401).json({ error: 'Invalid email or password' }); // same message for both cases
  }
  failed.delete(key);
  user.lastLoginAt = new Date();
  await user.save();
  res.json({ user: user.toSafeJSON(), token: signToken(user), expiresIn: TOKEN_TTL });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toSafeJSON(), tokenExpiresAt: new Date(req.auth.exp * 1000) });
});

export default router;
