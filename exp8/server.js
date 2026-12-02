// Exp 8 — ResultDesk: database-driven Student Management System (MongoDB + Express.js)
// with AI-assisted debugging and optimization. Built by Daksh Gautam.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from './lib/db.js';
import studentsRouter from './routes/students.js';
import Student from './models/Student.js';
import { makeStudents } from './lib/seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4108);
const app = express();

app.disable('x-powered-by');
if (process.env.RENDER) app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

app.use('/api/health', (_req, res, next) => { res.set('Access-Control-Allow-Origin', '*'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok', experiment: 8, app: 'ResultDesk', author: 'Daksh Gautam', apiVersion: 'v2', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
app.use('/api/students', studentsRouter);
if (process.env.DEBUG_V1 === 'true') app.use('/api/v1/students', (await import('./debugging/students.v1.js')).default);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

// [BUG 2, 3] one central error handler: clean JSON with the right status, never a stack trace
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
  if (err.name === 'ValidationError') return res.status(400).json({ error: 'Validation failed', details: Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.kind === 'Number' ? `${k.split('.').pop()} must be a number` : e.message])) });
  if (err.name === 'CastError') return res.status(400).json({ error: `Invalid value for ${err.path}` });
  if (err.code === 11000) return res.status(409).json({ error: `A student with this ${Object.keys(err.keyPattern || { rollNo: 1 })[0]} already exists` });
  console.error(err);
  // in DEBUG_V1 mode the raw error is shown on purpose (that is how v1 behaved); normally it stays private
  if (process.env.DEBUG_V1 === 'true') return res.status(500).json({ error: err.message, stack: err.stack?.split('\n').slice(0, 3) });
  res.status(500).json({ error: 'Something went wrong on the server' });
});

await connectDB({ dbName: 'resultdesk', localPort: 27108 });
await Student.syncIndexes();
if (!(await Student.estimatedDocumentCount())) {
  for (const s of makeStudents(60)) await new Student(s).save(); // .save() runs the SGPA hook
  console.log('[seed] added 60 demo students');
}
const server = app.listen(PORT, () => console.log(`[exp8] ResultDesk by Daksh Gautam → http://localhost:${PORT}${process.env.DEBUG_V1 === 'true' ? '  (v1 enabled)' : ''}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { server.close(); await disconnectDB(); process.exit(0); });
