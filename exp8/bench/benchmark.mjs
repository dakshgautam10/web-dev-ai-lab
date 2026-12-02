// Exp 8 — optimization benchmark (Daksh Gautam)
// Starts a temporary MongoDB, loads 20,000 students, and measures every optimization before vs after
// (median of 15 runs + explain('executionStats')). Writes bench/results.json and bench/bench-report.md.
// Run:  npm run bench
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { makeStudents } from '../lib/seed.js';
import { sgpa, hasBacklog } from '../lib/grades.js';

const N = Number(process.env.BENCH_N || 20000); const RUNS = 15;
const dir = path.dirname(fileURLToPath(import.meta.url));
const server = await MongoMemoryServer.create();
await mongoose.connect(server.getUri('resultdesk_bench'));
const col = mongoose.connection.db.collection('students');
const Plain = mongoose.model('BenchStudent', new mongoose.Schema({ name: String, rollNo: String, email: String, branch: String, semester: Number, marks: Array, sgpa: Number, backlog: Boolean }, { autoIndex: false }), 'students');

console.log(`Inserting ${N.toLocaleString()} students…`);
const docs = makeStudents(N, 11).map((d) => ({ ...d, sgpa: sgpa(d.marks), backlog: hasBacklog(d.marks) }));
for (let i = 0; i < docs.length; i += 5000) await col.insertMany(docs.slice(i, i + 5000));
const roll = docs[Math.floor(N * 0.81)].rollNo;

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
async function time(fn) { await fn(); const t = []; for (let i = 0; i < RUNS; i++) { const t0 = performance.now(); await fn(); t.push(performance.now() - t0); } return Math.round(median(t) * 100) / 100; }
async function plan(cursor) {
  const e = await cursor.explain('executionStats'); let p = e.queryPlanner.winningPlan; p = p.queryPlan || p;
  const st = []; for (let q = p; q; q = q.inputStage || q.inputStages?.[0]) st.push(q.stage);
  return { plan: st.join('→'), docs: e.executionStats.totalDocsExamined };
}

const rows = [];
const queries = [
  { name: 'Top 5 CSE students by SGPA', idx: { branch: 1, sgpa: -1, _id: 1 }, run: () => col.find({ branch: 'CSE' }).sort({ sgpa: -1, _id: 1 }).limit(5) },
  { name: 'Find one student by roll number', idx: { rollNo: 1 }, run: () => col.find({ rollNo: roll }).limit(1) },
  { name: 'Students with a backlog, lowest SGPA first (20)', idx: { backlog: 1, sgpa: 1 }, run: () => col.find({ backlog: true }).sort({ sgpa: 1 }).limit(20) },
  { name: 'Semester 5 IT class list (20)', idx: { semester: 1, branch: 1 }, run: () => col.find({ semester: 5, branch: 'IT' }).limit(20) },
];
for (const q of queries) {
  await col.dropIndexes(); // measure each index on its own (no help from an earlier one)
  const before = { ms: await time(() => q.run().toArray()), ...(await plan(q.run())) };
  await col.createIndex(q.idx);
  const after = { ms: await time(() => q.run().toArray()), ...(await plan(q.run())) };
  rows.push({ opt: 'OPT 1 — index', query: q.name, before, after });
}
// OPT 2 — lean(): plain objects instead of full Mongoose documents
rows.push({ opt: 'OPT 2 — .lean()', query: 'Read 1,000 students (read-only list)',
  before: { ms: await time(() => Plain.find().limit(1000)), plan: 'Mongoose documents' },
  after: { ms: await time(() => Plain.find().limit(1000).lean()), plan: 'plain objects' } });
// OPT 3 — projection: list columns only (marks arrays are big)
rows.push({ opt: 'OPT 3 — projection', query: 'Read 1,000 students, list columns only',
  before: { ms: await time(() => col.find().limit(1000).toArray()), plan: 'all fields incl. marks' },
  after: { ms: await time(() => col.find({}, { projection: { name: 1, rollNo: 1, branch: 1, semester: 1, sgpa: 1 } }).limit(1000).toArray()), plan: '5 fields' } });
// OPT 4 — page + count in parallel
const f = { branch: 'ECE' };
rows.push({ opt: 'OPT 4 — Promise.all', query: 'Page of results + total count',
  before: { ms: await time(async () => { await col.find(f).limit(10).toArray(); await col.countDocuments(f); }), plan: 'one after the other' },
  after: { ms: await time(() => Promise.all([col.find(f).limit(10).toArray(), col.countDocuments(f)])), plan: 'in parallel' } });
// OPT 5 — stats in MongoDB instead of Node.js
rows.push({ opt: 'OPT 5 — aggregation', query: `Branch-wise count + average SGPA (${N.toLocaleString()} students)`,
  before: { ms: await time(async () => { const all = await col.find().toArray(); const m = {}; for (const s of all) { (m[s.branch] ||= { n: 0, t: 0 }); m[s.branch].n++; m[s.branch].t += s.sgpa; } return m; }), plan: 'load all into Node.js' },
  after: { ms: await time(() => col.aggregate([{ $group: { _id: '$branch', n: { $sum: 1 }, avg: { $avg: '$sgpa' } } }]).toArray()), plan: '$group in MongoDB' } });

const fmt = (x) => `${x.ms} ms · ${x.plan}${x.docs !== undefined ? ` · ${x.docs.toLocaleString()} docs` : ''}`;
const when = new Date().toLocaleString('en-IN');
const md = [`Measured on ${when} · ${N.toLocaleString()} students · median of ${RUNS} runs · Node ${process.version}`, '',
  '| Optimization | Query | Before | After | Result |', '|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.opt} | ${r.query} | ${fmt(r.before)} | ${fmt(r.after)} | **${(r.before.ms / r.after.ms).toFixed(1)}×${r.before.ms > r.after.ms ? ' faster' : ''}** |`)].join('\n');
fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ when, N, rows }, null, 2));
fs.writeFileSync(path.join(dir, 'bench-report.md'), `# ResultDesk benchmark (Daksh Gautam)\n\n${md}\n`);
console.log(md);
await mongoose.disconnect(); await server.stop();
