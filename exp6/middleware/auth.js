// JWT helpers + route guards
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const TOKEN_TTL = '1h';
// JWT_SECRET comes from the environment; a random one is generated for local development
const SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production'
  ? (() => { throw new Error('JWT_SECRET must be set in production'); })()
  : crypto.randomBytes(32).toString('hex'));

export const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role, name: user.name }, SECRET, { expiresIn: TOKEN_TTL, algorithm: 'HS256' });

// requireAuth: "Authorization: Bearer <token>" → verify → load the user fresh from MongoDB
export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Please log in first' });
  try {
    const payload = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Account no longer exists' });
    req.user = user;
    next();
  } catch (e) {
    res.status(401).json({ error: e.name === 'TokenExpiredError' ? 'Session expired — log in again' : 'Invalid token' });
  }
}

// requireRole('warden'): 403 when a logged-in user has the wrong role
export const requireRole = (...roles) => (req, res, next) =>
  (roles.includes(req.user?.role) ? next() : res.status(403).json({ error: `Only ${roles.join(' / ')} can do this` }));
