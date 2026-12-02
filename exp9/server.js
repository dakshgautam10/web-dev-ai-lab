// Exp 9 — CodeMentor AI: Gemini / OpenAI text generation for code. Built by Daksh Gautam.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { generate, pickProvider, availableProviders, MODELS } from './lib/ai.js';
import { MODES, LANGS, LEVELS, systemPrompt, demoAnswer } from './lib/modes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4109);
const app = express();
app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.use(express.json({ limit: '24kb' }));
app.use((_req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); next(); });
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

// 12 requests / minute / IP — protects the free API quota
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now(); const list = (hits.get(req.ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 12) return res.status(429).json({ error: 'Too many requests — wait a minute' });
  list.push(now); hits.set(req.ip, list); next();
}

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 9, app: 'CodeMentor AI', author: 'Daksh Gautam', ai: pickProvider() }));
app.get('/api/config', (_req, res) => {
  const active = pickProvider();
  res.json({ active, model: MODELS[active], demo: active === 'demo', providers: availableProviders(), modes: Object.fromEntries(Object.entries(MODES).map(([k, m]) => [k, { label: m.label, icon: m.icon }])), langs: LANGS, levels: Object.keys(LEVELS) });
});

// POST /api/review { code, mode, lang, target, level, provider }
app.post('/api/review', rateLimit, async (req, res) => {
  const { code = '', mode = 'explain', lang = 'JavaScript', target = 'Python', level = 'beginner', provider = 'auto' } = req.body || {};
  const details = {};
  const text = String(code);
  if (text.trim().length < 5) details.code = 'Paste at least a few characters of code';
  if (text.length > 6000) details.code = 'Keep the code under 6000 characters';
  if (!MODES[mode]) details.mode = 'Unknown mode';
  if (!LANGS.includes(lang)) details.lang = 'Unknown language';
  if (mode === 'convert' && (!LANGS.includes(target) || target === lang)) details.target = 'Pick a different target language';
  if (!LEVELS[level]) details.level = 'Unknown level';
  if (Object.keys(details).length) return res.status(400).json({ error: 'Validation failed', details });
  try {
    const p = pickProvider(provider);
    const r = await generate({ provider: p, system: systemPrompt(mode, level, lang, target), messages: [{ role: 'user', content: `\`\`\`${lang}\n${text}\n\`\`\`` }], maxTokens: 1200, demo: () => demoAnswer(mode, text, lang, target) });
    res.json({ ...r, mode });
  } catch (e) {
    res.status(e.status || 502).json({ error: e.message });
  }
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
app.use((err, _req, res, _next) => res.status(err.type === 'entity.too.large' ? 413 : 400).json({ error: err.type === 'entity.too.large' ? 'Code is too large' : 'Invalid request' }));

app.listen(PORT, () => console.log(`[exp9] CodeMentor AI by Daksh Gautam → http://localhost:${PORT} (AI: ${pickProvider()})`));
