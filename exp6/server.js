// Exp 6 — HostelFix: user authentication (register / login) and role-based authorization
// (student / warden) with Express.js, MongoDB, bcrypt and JWT. Built by Daksh Gautam.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './lib/db.js';
import authRouter from './routes/auth.js';
import complaintsRouter from './routes/complaints.js';
import User from './models/User.js';
import Complaint from './models/Complaint.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4106);
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', process.env.RENDER ? 1 : 'loopback');
// [Exp14 FIX 4] Content-Security-Policy + other security headers
const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com", "img-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
app.use(compression()); // [Exp14 PERF 1] gzip
app.use(express.json({ limit: '32kb' })); // [Exp14 FIX 5] small limit; too large → 413 below
app.use((req, res, next) => {
  res.set({ 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin' });
  if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
  next();
});
// [Exp14 PERF 2] cache CSS/JS for an hour, always re-check HTML
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res, file) => res.set('Cache-Control', /\.(css|js)$/.test(file) ? 'public, max-age=3600' : 'no-cache') }));

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 6, app: 'HostelFix', author: 'Daksh Gautam', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
app.use('/api/auth', authRouter);
app.use('/api/complaints', complaintsRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' }); // [Exp14 FIX 5]
  if (err.name === 'ValidationError') return res.status(400).json({ error: 'Validation failed', details: Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.message])) });
  if (err.code === 11000) return res.status(409).json({ error: 'Duplicate value' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

// demo accounts for the practical (turn off with SEED_DEMO=false)
export const DEMO = [
  { name: 'Warden Sharma', email: 'warden@hostelfix.test', password: 'Warden@2026', role: 'warden' },
  { name: 'Daksh Gautam', email: 'daksh@hostelfix.test', password: 'Daksh@2026', role: 'student', room: 'B-112' },
  { name: 'Riya Singh', email: 'riya@hostelfix.test', password: 'Riya@2026', role: 'student', room: 'C-204' },
];
async function seed() {
  if (process.env.SEED_DEMO === 'false') return;
  const users = {};
  for (const d of DEMO) {
    users[d.email] = (await User.findOne({ email: d.email })) || (await User.create({ ...d, passwordHash: await bcrypt.hash(d.password, 10) }));
  }
  if (await Complaint.estimatedDocumentCount()) return;
  const daksh = users['daksh@hostelfix.test']; const riya = users['riya@hostelfix.test'];
  await Complaint.insertMany([
    { title: 'Fan regulator not working', category: 'Electrical', description: 'Ceiling fan runs only at full speed; regulator knob is loose.', priority: 'medium', room: daksh.room, student: daksh._id, status: 'in-progress', wardenNote: 'Electrician visiting tomorrow 11 am', history: [{ status: 'open', note: 'Complaint raised', by: daksh.name }, { status: 'in-progress', note: 'Electrician visiting tomorrow 11 am', by: 'Warden Sharma' }] },
    { title: 'Wi-Fi drops every evening', category: 'Wi-Fi', description: 'Hostel Wi-Fi disconnects between 9 and 11 pm on the 1st floor of block B.', priority: 'high', room: daksh.room, student: daksh._id, history: [{ status: 'open', note: 'Complaint raised', by: daksh.name }] },
    { title: 'Tap leaking in washroom', category: 'Plumbing', description: 'The second tap in the C-block washroom leaks all night.', priority: 'low', room: riya.room, student: riya._id, status: 'resolved', wardenNote: 'Washer replaced', history: [{ status: 'open', note: 'Complaint raised', by: riya.name }, { status: 'resolved', note: 'Washer replaced', by: 'Warden Sharma' }] },
  ]);
  console.log('[seed] demo users + 3 complaints');
}

await connectDB({ dbName: 'hostelfix', localPort: 27106 });
await Promise.all([User.syncIndexes(), Complaint.syncIndexes()]);
await seed();
const server = app.listen(PORT, () => console.log(`[exp6] HostelFix by Daksh Gautam → http://localhost:${PORT}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { server.close(); await disconnectDB(); process.exit(0); });
