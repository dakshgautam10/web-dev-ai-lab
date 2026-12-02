// /api/auth — register (students only), login, current user
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken, requireAuth, TOKEN_TTL } from '../middleware/auth.js';

const router = Router();
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_RX = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const MAX_EMAIL = 254; // [Exp14 FIX 1] RFC 5321 limit, checked BEFORE the regex (no long backtracking)

// [Exp14 FIX 2] a real bcrypt hash for unknown emails, so a wrong email takes as long as a wrong password
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-real-password', 10);

// [Exp14 FIX 3] at most 10 new accounts per IP per 15 minutes
const signups = new Map();
function registerLimit(req, res, next) {
  const now = Date.now();
  const list = (signups.get(req.ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (list.length >= 10) return res.status(429).json({ error: 'Too many accounts created from this network — try again later' });
  list.push(now); signups.set(req.ip, list); next();
}

// brute-force protection: 5 wrong passwords → that email is locked for 5 minutes
const failed = new Map(); // email → { count, until }
const LOCK_MS = 5 * 60 * 1000;
// [Exp14 FIX 6] forget old entries so the map cannot grow forever
setInterval(() => { const now = Date.now(); for (const [k, f] of failed) if (!f.until || f.until < now) failed.delete(k); }, 10 * 60 * 1000).unref();

router.post('/register', registerLimit, async (req, res, next) => {
  try {
    const { name = '', email = '', password = '', room = '' } = req.body || {};
    const details = {};
    if (String(name).trim().length < 2) details.name = 'Name must be at least 2 characters';
    const mail = String(email).trim();
    if (!mail || mail.length > MAX_EMAIL || !EMAIL_RX.test(mail)) details.email = 'Enter a valid email';
    if (!PASSWORD_RX.test(String(password))) details.password = 'At least 8 characters with a letter and a number';
    if (!/^[A-D]-\d{3}$/i.test(String(room).trim())) details.room = 'Room looks like B-112';
    if (Object.keys(details).length) return res.status(400).json({ error: 'Validation failed', details });
    if (await User.exists({ email: String(email).trim().toLowerCase() })) return res.status(409).json({ error: 'An account with this email already exists' });
    // role is NEVER taken from the body — every new account is a student
    const user = await User.create({ name: String(name).trim(), email, room, role: 'student', passwordHash: await bcrypt.hash(String(password), 10) });
    res.status(201).json({ user: user.toSafeJSON(), token: signToken(user), expiresIn: TOKEN_TTL });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    if (email.length > MAX_EMAIL) return res.status(401).json({ error: 'Wrong email or password' });
    const f = failed.get(email);
    if (f?.until > Date.now()) return res.status(429).json({ error: `Too many attempts — try again in ${Math.ceil((f.until - Date.now()) / 60000)} min` });
    const user = await User.findOne({ email }).select('+passwordHash');
    // always run bcrypt, even when the user does not exist [Exp14 FIX 2]
    const ok = (await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH)) && Boolean(user);
    if (!ok) {
      const n = (f?.count || 0) + 1;
      failed.set(email, { count: n, until: n >= 5 ? Date.now() + LOCK_MS : 0 });
      return res.status(401).json({ error: 'Wrong email or password' }); // one generic message
    }
    failed.delete(email);
    user.lastLoginAt = new Date(); await user.save();
    res.json({ user: user.toSafeJSON(), token: signToken(user), expiresIn: TOKEN_TTL });
  } catch (e) { next(e); }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toSafeJSON() }));

export default router;
