// Exp 11 — PitchCraft: AI content generation for emails, LinkedIn posts and career documents. Built by Daksh Gautam.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { generate, pickProvider, availableProviders, MODELS } from './lib/ai.js';
import { TYPES, TONES, LENGTHS, REFINES, DEFAULT_PROFILE, buildPrompt, demoText } from './lib/formats.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4111);
const app = express();
app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.use(express.json({ limit: '24kb' }));
app.use((_req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); next(); });
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now(); const list = (hits.get(req.ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 15) return res.status(429).json({ error: 'Too many requests — wait a minute' });
  list.push(now); hits.set(req.ip, list); next();
}
const str = (v, max) => String(v ?? '').trim().slice(0, max);

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 11, app: 'PitchCraft', author: 'Daksh Gautam', ai: pickProvider() }));
app.get('/api/config', (_req, res) => { const a = pickProvider(); res.json({ active: a, model: MODELS[a], demo: a === 'demo', providers: availableProviders(), types: Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, { label: t.label, icon: t.icon }])), tones: Object.keys(TONES), lengths: Object.keys(LENGTHS), refines: Object.keys(REFINES), profile: DEFAULT_PROFILE }); });

// POST /api/write { type, tone, length, role, company, notes, profile, refine?: { action, text } }
app.post('/api/write', rateLimit, async (req, res) => {
  const b = req.body || {}; const details = {};
  if (!TYPES[b.type]) details.type = 'Unknown content type';
  if (!TONES[b.tone]) details.tone = 'Unknown tone';
  if (!(b.length in LENGTHS)) details.length = 'Unknown length';
  const profile = { name: str(b.profile?.name, 60), headline: str(b.profile?.headline, 160), highlights: str(b.profile?.highlights, 900), skills: str(b.profile?.skills, 300) };
  if (profile.name.length < 2) details.name = 'Your name is required';
  if (profile.highlights.length < 20) details.highlights = 'Add at least one real highlight (20+ characters)';
  if (b.refine && (!REFINES[b.refine.action] || !str(b.refine.text, 6000))) details.refine = 'Unknown refine action or empty text';
  if (Object.keys(details).length) return res.status(400).json({ error: 'Validation failed', details });
  const body = { type: b.type, tone: b.tone, length: b.length, role: str(b.role, 80), company: str(b.company, 80), notes: str(b.notes, 600), profile };
  try {
    const { system, user } = buildPrompt(body);
    const messages = b.refine
      ? [{ role: 'user', content: user }, { role: 'assistant', content: str(b.refine.text, 6000) }, { role: 'user', content: `Rewrite the text above. ${REFINES[b.refine.action]} Return only the new text.` }]
      : [{ role: 'user', content: user }];
    const r = await generate({ provider: pickProvider(), system, messages, maxTokens: 900, demo: () => (b.refine ? `${str(b.refine.text, 6000).replace(/\n\n\[Demo mode.*$/s, '')}\n\n[Demo mode: refine needs an API key]` : demoText(body)) });
    res.json(r);
  } catch (e) { res.status(e.status || 502).json({ error: e.message }); }
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
app.use((err, _req, res, _next) => res.status(400).json({ error: err.type === 'entity.too.large' ? 'Request is too large' : 'Invalid request' }));

app.listen(PORT, () => console.log(`[exp11] PitchCraft by Daksh Gautam → http://localhost:${PORT} (AI: ${pickProvider()})`));
