// Exp 7 — EventHub: RESTful API + OpenAPI (Swagger UI) + Postman/Newman tests. Built by Daksh Gautam.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { connectDB, disconnectDB } from './lib/db.js';
import eventsRouter from './routes/events.js';
import Event from './models/Event.js';
import openapi from './docs/openapi.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4107);
const app = express();

app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));
app.use('/postman', express.static(path.join(__dirname, 'postman')));

// API docs: raw spec + Swagger UI (with Daksh's name bar and colours)
app.get('/api/openapi.json', (_req, res) => res.json(openapi));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, {
  customSiteTitle: 'EventHub API docs · Daksh Gautam',
  customCssUrl: ['/swagger-theme.css'],
  customJs: '/swagger-namebar.js',
}));

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 7, app: 'EventHub API', author: 'Daksh Gautam', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
app.use('/api/events', eventsRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
  if (err.name === 'ValidationError') return res.status(400).json({ error: 'Validation failed', details: Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k.split('.')[0], e.kind === 'Number' || e.kind === 'Date' ? `${k} has an invalid value` : e.message])) });
  if (err.name === 'CastError') return res.status(400).json({ error: `Invalid value for ${err.path}` });
  if (err.code === 11000) return res.status(409).json({ error: 'An event with this title already exists for this club' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

async function seed() {
  if (await Event.estimatedDocumentCount()) return;
  const at = (days, h = 10) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d; };
  await Event.insertMany([
    { title: 'Git & GitHub crash course', club: 'Coding Circle', category: 'Workshop', venue: 'Lab block B · 204', startsAt: at(5), seats: 60, registered: 41, fee: 0, tags: ['git', 'beginner'] },
    { title: 'MERN in one night', club: 'Coding Circle', category: 'Workshop', venue: 'Seminar hall 2', startsAt: at(12, 18), seats: 80, registered: 72, fee: 99, tags: ['mern', 'react', 'node'] },
    { title: 'How I cracked SIH (talk by Daksh Gautam)', club: 'Coding Circle', category: 'Talk', venue: 'Auditorium', startsAt: at(8, 16), seats: 300, registered: 188, fee: 0, tags: ['hackathon', 'sih'] },
    { title: 'Inter-branch cricket', club: 'Sports Council', category: 'Sports', venue: 'Main ground', startsAt: at(15, 8), seats: 22, registered: 22, fee: 0, tags: ['cricket'] },
    { title: 'Open mic night', club: 'Cultural Society', category: 'Cultural', venue: 'Amphitheatre', startsAt: at(20, 19), seats: 150, registered: 64, fee: 50, tags: ['music', 'poetry'] },
    { title: 'Intro to LLM APIs', club: 'AI Club', category: 'Tech', venue: 'Lab block A · 101', startsAt: at(3, 14), seats: 40, registered: 39, fee: 0, tags: ['ai', 'gemini'] },
    { title: 'Resume review hour', club: 'Training & Placement Cell', category: 'Talk', venue: 'T&P office', startsAt: at(-2, 11), seats: 30, registered: 30, fee: 0, tags: ['placement'] },
  ]);
  console.log('[seed] added 7 demo events');
}

await connectDB({ dbName: 'eventhub', localPort: 27107 });
await Event.syncIndexes();
await seed();
const server = app.listen(PORT, () => console.log(`[exp7] EventHub API by Daksh Gautam → http://localhost:${PORT}  (docs: /api-docs)`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { server.close(); await disconnectDB(); process.exit(0); });
