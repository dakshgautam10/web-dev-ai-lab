// Exp 5 — Lost & Found Desk: CRUD web app with Node.js, Express.js and MongoDB. Built by Daksh Gautam.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from './lib/db.js';
import itemsRouter from './routes/items.js';
import Item from './models/Item.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4105);
const app = express();

app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Made-By': 'Daksh Gautam' }); next(); });
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 5, app: 'Lost & Found Desk', author: 'Daksh Gautam', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
app.use('/api/items', itemsRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

// one central error handler → clean JSON, never a stack trace
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
  if (err.name === 'ValidationError') return res.status(400).json({ error: 'Validation failed', details: Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.kind === 'Date' ? 'Enter a valid date' : e.message])) });
  if (err.name === 'CastError') return res.status(400).json({ error: `Invalid value for ${err.path}` });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

async function seed() {
  if (await Item.estimatedDocumentCount()) return;
  const d = (days) => new Date(Date.now() - days * 86400000);
  await Item.insertMany([
    { title: 'Black boAt earbuds case', type: 'lost', category: 'Electronics', description: 'Matte black case, small scratch on the lid.', location: 'Library 2nd floor', date: d(1), contactName: 'Daksh Gautam', contact: 'daksh.g1012@gmail.com' },
    { title: 'College ID card — Riya S.', type: 'found', category: 'ID card', description: 'Found near the main gate, handed to security.', location: 'Main gate', date: d(0), contactName: 'Security desk', contact: '9876501234' },
    { title: 'Steel water bottle (blue)', type: 'found', category: 'Bottle', description: 'Milton bottle with a sticker of a rocket.', location: 'Lab block B, room 204', date: d(2), contactName: 'Lab assistant', contact: '9988776655' },
    { title: 'OS handwritten notes', type: 'lost', category: 'Books & notes', description: 'Spiral notebook, unit 3 and 4. Name on the first page.', location: 'Canteen', date: d(3), contactName: 'Arjun K.', contact: 'arjun.k@example.com' },
    { title: 'Bike keys with red keychain', type: 'found', category: 'Keys', description: 'Honda key with a small red bottle-opener keychain.', location: 'Parking area', date: d(1), contactName: 'Neha M.', contact: '9123456780' },
    { title: 'Grey hoodie', type: 'lost', category: 'Clothing', description: 'Grey hoodie with "JU" print, size M.', location: 'Auditorium', date: d(5), contactName: 'Daksh Gautam', contact: 'daksh.g1012@gmail.com', status: 'returned' },
    { title: 'Brown leather wallet', type: 'found', category: 'Wallet', description: 'Has a metro card; no cash. Kept with the warden.', location: 'Boys hostel block A', date: d(4), contactName: 'Hostel warden', contact: '9001122334' },
    { title: 'Casio fx-991ES calculator', type: 'lost', category: 'Electronics', description: 'Name scratched on the back.', location: 'Exam hall 3', date: d(6), contactName: 'Priya R.', contact: 'priya.r@example.com' },
  ]);
  console.log('[seed] added 8 demo items');
}

await connectDB({ dbName: 'lostfound', localPort: 27105 });
await Item.syncIndexes();
await seed();
const server = app.listen(PORT, () => console.log(`[exp5] Lost & Found Desk by Daksh Gautam → http://localhost:${PORT}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { server.close(); await disconnectDB(); process.exit(0); });
