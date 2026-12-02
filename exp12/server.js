// Exp 12 — PosterLab: AI image generation (Pollinations / OpenAI) + AI captions for event posters. Built by Daksh Gautam.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { generateImage, STYLES, ASPECTS, imageProviders } from './lib/images.js';
import { generate, pickProvider, MODELS } from './lib/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4112);
const OUT = path.join(__dirname, 'generated'); fs.mkdirSync(OUT, { recursive: true });
const INDEX = path.join(OUT, 'index.json');
const readIndex = () => { try { return JSON.parse(fs.readFileSync(INDEX, 'utf8')); } catch { return []; } };

const app = express();
app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.use(express.json({ limit: '16kb' }));
app.use((_req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); next(); });
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

const hits = new Map();
const limiter = (max) => (req, res, next) => {
  const key = `${req.ip}|${req.path}`; const now = Date.now(); const list = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (list.length >= max) return res.status(429).json({ error: 'Too many requests — wait a minute', retryAfter: 60 });
  list.push(now); hits.set(key, list); next();
};
const str = (v, max) => String(v ?? '').trim().slice(0, max);

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 12, app: 'PosterLab', author: 'Daksh Gautam', ai: pickProvider() }));
app.get('/api/poster/config', (_req, res) => res.json({
  styles: Object.fromEntries(Object.entries(STYLES).map(([k, s]) => [k, s.label])), aspects: ASPECTS,
  image: imageProviders(), text: { active: pickProvider(), model: MODELS[pickProvider()], demo: pickProvider() === 'demo' },
}));

// POST /api/poster/background { theme, style, aspect, seed } → AI image saved on the server
app.post('/api/poster/background', limiter(8), async (req, res) => {
  const theme = str(req.body?.theme, 300); const { style = 'neon', aspect = 'poster' } = req.body || {};
  const details = {};
  if (theme.length < 3) details.theme = 'Describe the background in 3–300 characters';
  if (!STYLES[style]) details.style = 'Unknown style';
  if (!ASPECTS[aspect]) details.aspect = 'Unknown size';
  const seed = req.body?.seed === undefined || req.body.seed === '' ? undefined : Number(req.body.seed);
  if (seed !== undefined && (!Number.isInteger(seed) || seed < 1 || seed > 999999)) details.seed = 'Seed must be 1–999999';
  if (Object.keys(details).length) return res.status(400).json({ error: 'Validation failed', details });
  try {
    // posters need space for text → ask for a background without words
    const img = await generateImage({ prompt: `${theme}, poster background, no text, no letters, empty space at the bottom for a title`, style, aspect, seed, provider: process.env.OPENAI_API_KEY ? 'openai' : 'auto' });
    const ext = img.type === 'image/svg+xml' ? 'svg' : img.type === 'image/png' ? 'png' : 'jpg';
    const id = crypto.randomUUID().slice(0, 8); const file = `${id}.${ext}`;
    fs.writeFileSync(path.join(OUT, file), img.buf);
    const item = { id, file, url: `/generated/${file}`, theme, style, aspect, seed: img.seed, provider: img.provider, width: img.width, height: img.height, ms: img.ms, createdAt: new Date().toISOString() };
    const list = [item, ...readIndex()];
    for (const old of list.slice(30)) fs.rmSync(path.join(OUT, old.file), { force: true });
    fs.writeFileSync(INDEX, JSON.stringify(list.slice(0, 30), null, 1));
    res.status(201).json(item);
  } catch (err) {
    if (err.retryAfter) res.set('Retry-After', String(err.retryAfter));
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Image generation failed', ...(err.retryAfter ? { retryAfter: err.retryAfter } : {}) });
  }
});

// generated files by safe name only (no path traversal)
app.get('/generated/:file', (req, res) => {
  if (!/^[a-f0-9-]{8}\.(png|jpg|svg)$/.test(req.params.file)) return res.status(400).json({ error: 'Bad file name' });
  const f = path.join(OUT, req.params.file);
  if (!fs.existsSync(f)) return res.status(404).json({ error: 'Not found' });
  if (f.endsWith('.svg')) res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  res.sendFile(f);
});
app.get('/api/poster/gallery', (_req, res) => res.json({ data: readIndex() }));

// POST /api/poster/caption { title, date, venue, organiser, vibe } → Instagram caption + hashtags (text AI)
app.post('/api/poster/caption', limiter(15), async (req, res) => {
  const ev = { title: str(req.body?.title, 80), date: str(req.body?.date, 60), venue: str(req.body?.venue, 80), organiser: str(req.body?.organiser, 80), vibe: str(req.body?.vibe, 200) };
  if (ev.title.length < 3) return res.status(400).json({ error: 'Validation failed', details: { title: 'Event title is required' } });
  try {
    const r = await generate({
      provider: pickProvider(),
      system: 'You write Instagram captions for college events (a lab project by Daksh Gautam). Return: one hook line, 2–3 short lines with the key details (what, when, where), a call to action to register, then a blank line and 8 relevant hashtags. Use 2–4 emojis. Never invent prizes, fees or speakers.',
      messages: [{ role: 'user', content: `Event: ${ev.title}\nWhen: ${ev.date || '[date]'}\nWhere: ${ev.venue || '[venue]'}\nOrganised by: ${ev.organiser || '[club]'}\nVibe: ${ev.vibe || 'fun, techy'}` }],
      maxTokens: 400,
      demo: () => `🚀 ${ev.title} is coming!\n📅 ${ev.date || '[date]'}  📍 ${ev.venue || '[venue]'}\nBrought to you by ${ev.organiser || '[club]'} — bring your friends.\n👉 Register now, seats are limited!\n\n#${ev.title.replace(/[^a-z0-9]/gi, '').toLowerCase()} #collegeevents #techfest #students #jaipur #coding #community #register\n\n[Demo mode: template caption — add GEMINI_API_KEY for an AI caption]`,
    });
    res.json(r);
  } catch (e) { res.status(e.status || 502).json({ error: e.message }); }
});

// POST /api/poster/enhance { theme } → a richer background prompt
app.post('/api/poster/enhance', limiter(15), async (req, res) => {
  const theme = str(req.body?.theme, 200);
  if (theme.length < 3) return res.status(400).json({ error: 'Validation failed', details: { theme: 'Write 3–200 characters' } });
  try {
    const r = await generate({ provider: pickProvider(), system: 'Rewrite the idea as ONE vivid prompt for an AI image generator making a POSTER BACKGROUND: subject, setting, lighting, colours, mood, max 45 words, and say "no text". Return only the prompt.', messages: [{ role: 'user', content: theme }], maxTokens: 200, demo: () => `${theme}, dramatic lighting, bold colours, depth of field, clean composition, no text` });
    res.json(r);
  } catch (e) { res.status(e.status || 502).json({ error: e.message }); }
});
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));
app.use((err, _req, res, _next) => res.status(400).json({ error: err.type === 'entity.too.large' ? 'Request is too large' : 'Invalid request' }));

app.listen(PORT, () => console.log(`[exp12] PosterLab by Daksh Gautam → http://localhost:${PORT}`));
