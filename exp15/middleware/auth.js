// Authentication + authorization middleware
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getJwtSecret } from '../lib/db.js';

const SECRET = getJwtSecret();
export const TOKEN_TTL = process.env.JWT_EXPIRES_IN || '1h';

export function signToken(user) {
  // payload keeps only what the server needs to authorize a request
  return jwt.sign({ sub: String(user._id), role: user.role, name: user.name }, SECRET, { expiresIn: TOKEN_TTL });
}

// requireAuth: reads "Authorization: Bearer <token>", verifies it, loads the user
export async function requireAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Login required (missing Bearer token)' });
  }
  let payload;
  try {
    payload = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Session expired — please log in again' : 'Invalid token';
    return res.status(401).json({ error: msg });
  }
  // the user may have been deleted or had their role changed since the token was issued
  const user = await User.findById(payload.sub);
  if (!user) return res.status(401).json({ error: 'Account no longer exists' });
  req.user = user;
  req.auth = { id: String(user._id), role: user.role, exp: payload.exp };
  next();
}

// requireRole('admin'): must run after requireAuth
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Forbidden — this action needs the ${roles.join(' / ')} role` });
    }
    next();
  };
}
