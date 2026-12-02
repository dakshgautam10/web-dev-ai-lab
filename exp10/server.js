// Exp 10 — Brew & Byte: AI chatbot for a (fictional) business website using Generative AI APIs. Built by Daksh Gautam.
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { generate, pickProvider, availableProviders, MODELS } from './lib/ai.js';
import { CAFE, SUGGESTIONS, SYSTEM, demoReply } from './lib/cafe.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4110);
const app = express();
app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.use(express.json({ limit: '8kb' }));
app.use((_req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); next(); });
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

// chat memory: last 12 messages per session, forgotten after 30 idle minutes
const sessions = new Map();
const IDLE = 30 * 60 * 1000;
setInterval(() => { const now = Date.now(); for (const [id, s] of sessions) if (now - s.at > IDLE) sessions.delete(id); }, 5 * 60 * 1000).unref();
function getSession(id) {
  let s = typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id) ? sessions.get(id) : null;
  if (!s) { id = crypto.randomUUID(); s = { history: [], at: Date.now() }; sessions.set(id, s); }
  s.at = Date.now(); return { id, s };
}
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now(); const list = (hits.get(req.ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 20) return res.status(429).json({ error: 'Too many messages — wait a minute' });
  list.push(now); hits.set(req.ip, list); next();
}

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 10, app: 'Brew & Byte chatbot', author: 'Daksh Gautam', ai: pickProvider() }));
app.get('/api/cafe', (_req, res) => res.json(CAFE));
app.get('/api/chat/config', (_req, res) => { const a = pickProvider(); res.json({ bot: 'Byte', active: a, model: MODELS[a], demo: a === 'demo', providers: availableProviders(), suggestions: SUGGESTIONS }); });

app.post('/api/chat', rateLimit, async (req, res) => {
  const message = String(req.body?.message ?? '').trim();
  if (!message || message.length > 500) return res.status(400).json({ error: 'Validation failed', details: { message: 'Write 1–500 characters' } });
  const { id, s } = getSession(req.body?.sessionId);
  try {
    const r = await generate({ provider: pickProvider(), system: SYSTEM, messages: [...s.history, { role: 'user', content: message }], maxTokens: 400, demo: () => demoReply(message, s.history) });
    s.history.push({ role: 'user', content: message }, { role: 'assistant', content: r.text });
    s.history = s.history.slice(-12);
    res.json({ reply: r.text, sessionId: id, provider: r.provider, model: r.model, demo: r.demo });
  } catch (e) { res.status(e.status || 502).json({ error: e.message, sessionId: id }); }
});
app.delete('/api/chat/:id', (req, res) => { sessions.delete(req.params.id); res.status(204).end(); });
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
app.use((err, _req, res, _next) => res.status(400).json({ error: err.type === 'entity.too.large' ? 'Message is too large' : 'Invalid request' }));

app.listen(PORT, () => console.log(`[exp10] Brew & Byte chatbot by Daksh Gautam → http://localhost:${PORT} (AI: ${pickProvider()})`));
