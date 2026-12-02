// Exp 15 — wDigAI: complete AI-enabled full-stack web application (personal finance manager).
// Responsive SPA + Express REST API + MongoDB Atlas + JWT auth + Gemini insights + Render. Built by Daksh Gautam.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './lib/db.js';
import { pickProvider, MODELS } from './lib/ai.js';
import authRouter from './routes/auth.js';
import financeRouter from './routes/finance.js';
import User from './models/User.js';
import { Tx, Budget, Insight } from './models/Finance.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4115);
const isProd = process.env.NODE_ENV === 'production';
const app = express();

const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com", "img-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
app.set('trust proxy', isProd ? 1 : 'loopback');
app.disable('x-powered-by');
app.use(compression());
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  res.set({ 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin' });
  if (isProd) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 15, app: 'wDigAI', author: 'Daksh Gautam', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', ai: pickProvider() }));
app.get('/api/config', (_req, res) => { const a = pickProvider(); res.json({ ai: { active: a, model: MODELS[a], demo: a === 'demo' }, demoAccount: process.env.SEED_DEMO !== 'false' }); });
app.use('/api/auth', authRouter);
app.use('/api', financeRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
  if (err.name === 'ValidationError') return res.status(400).json({ error: 'Validation failed', details: Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.kind === 'Number' || e.kind === 'Date' ? `${k} has an invalid value` : e.message])) });
  if (err.name === 'CastError') return res.status(400).json({ error: `Invalid value for ${err.path}` });
  if (err.code === 11000) return res.status(409).json({ error: 'Duplicate value' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

// ---------- demo account (SEED_DEMO=false turns it off) ----------
async function seed() {
  if (process.env.SEED_DEMO === 'false') return;
  const email = 'daksh@wdigai.test';
  let u = await User.findOne({ email });
  if (!u) u = await User.create({ name: 'Daksh Gautam', email, passwordHash: await bcrypt.hash('Daksh@2026', 10) });
  if (await Tx.exists({ owner: u._id })) return;
  const now = new Date(); const rows = [];
  const add = (monthsAgo, day, type, amount, category, note) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, Math.min(day, monthsAgo ? 28 : now.getUTCDate()), 12)); rows.push({ owner: u._id, type, amount, category, note, date: d }); };
  for (const m of [0, 1]) {
    add(m, 1, 'income', 12000, 'Pocket money', 'Monthly pocket money');
    add(m, 5, 'income', 4000, 'Freelance', 'Landing page for a café');
    add(m, 2, 'expense', 4500, 'Rent', 'PG share');
    add(m, 3, 'expense', 420, 'Food', 'Canteen thali × 6');
    add(m, 4, 'expense', 299, 'Food', 'Exam-night combo');
    add(m, 6, 'expense', 650, 'Travel', 'Metro card recharge');
    add(m, 8, 'expense', 1299, 'Shopping', 'Mechanical keyboard (sale)');
    add(m, 9, 'expense', 399, 'Bills', 'Mobile recharge');
    add(m, 11, 'expense', 760, 'Food', 'Pizza with the hackathon team');
    add(m, 12, 'expense', 499, 'Education', 'DSA course');
    add(m, 14, 'expense', 350, 'Entertainment', 'Movie');
    add(m, 15, 'expense', m ? 1800 : 2400, 'Food', 'Swiggy orders');
  }
  await Tx.insertMany(rows);
  const month = now.toISOString().slice(0, 7);
  await Budget.insertMany([{ owner: u._id, month, category: 'Food', limit: 3500 }, { owner: u._id, month, category: 'Shopping', limit: 1500 }, { owner: u._id, month, category: 'Travel', limit: 1000 }]);
  console.log('[seed] demo account daksh@wdigai.test with 2 months of transactions');
}

await connectDB();
await Promise.all([User.syncIndexes(), Tx.syncIndexes(), Budget.syncIndexes(), Insight.syncIndexes()]);
await seed();
const server = app.listen(PORT, () => console.log(`[exp15] wDigAI by Daksh Gautam → http://localhost:${PORT} (AI: ${pickProvider()})`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { server.close(); await disconnectDB(); process.exit(0); });
