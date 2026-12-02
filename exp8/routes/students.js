// /api/students — v2 (debugged + optimized). Each fix is tagged [BUG n] / [OPT n]; see DEBUG_LOG.md.
import { Router } from 'express';
import mongoose from 'mongoose';
import Student, { BRANCHES } from '../models/Student.js';

const router = Router();
const FIELDS = ['name', 'rollNo', 'email', 'branch', 'semester', 'marks'];
const SORTS = { name: { name: 1, _id: 1 }, roll: { rollNo: 1 }, '-sgpa': { sgpa: -1, _id: 1 }, sgpa: { sgpa: 1, _id: 1 } };
const LIST_FIELDS = 'name rollNo email branch semester sgpa backlog';              // [OPT 3] projection
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');                    // [BUG 4] escape user input
const pick = (b = {}) => Object.fromEntries(FIELDS.filter((f) => b[f] !== undefined).map((f) => [f, b[f]]));
const validId = (req, res, next) => (mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ error: 'Invalid student id' })); // [BUG 2]

function buildFilter(q) {
  const filter = {};
  if (BRANCHES.includes(q.branch)) filter.branch = q.branch;
  if (q.semester && Number(q.semester) >= 1 && Number(q.semester) <= 8) filter.semester = Number(q.semester);
  if (q.backlog === 'true') filter.backlog = true;
  if (q.search?.trim()) { const rx = new RegExp(escapeRx(q.search.trim().slice(0, 60)), 'i'); filter.$or = [{ name: rx }, { rollNo: rx }, { email: rx }]; }
  return filter;
}

// GET /api/students?search=&branch=&semester=&backlog=&sort=&page=&limit=
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));          // [BUG 6] cap the limit
    const sort = SORTS[req.query.sort] || SORTS.name;                                        // [BUG 6] whitelist sort
    const filter = buildFilter(req.query);
    const [data, total] = await Promise.all([                                                // [OPT 4] run both at once
      Student.find(filter, LIST_FIELDS).sort(sort).skip((page - 1) * limit).limit(limit).lean(), // [BUG 7] (page − 1) · limit, [OPT 2] lean
      Student.countDocuments(filter),
    ]);
    res.json({ data, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (e) { next(e); }
});

// [BUG 5] static routes BEFORE "/:id", otherwise "stats" is treated as an id
// GET /api/students/stats — one aggregation instead of loading every student into Node.js [OPT 5]
router.get('/stats', async (_req, res, next) => {
  try {
    const [overall = { total: 0, avg: 0, backlogs: 0 }] = await Student.aggregate([{ $group: { _id: null, total: { $sum: 1 }, avg: { $avg: '$sgpa' }, backlogs: { $sum: { $cond: ['$backlog', 1, 0] } } } }]);
    const byBranch = await Student.aggregate([{ $group: { _id: '$branch', count: { $sum: 1 }, avg: { $avg: '$sgpa' }, top: { $max: '$sgpa' } } }, { $sort: { _id: 1 } }]);
    res.json({ total: overall.total, avgSgpa: Math.round((overall.avg || 0) * 100) / 100, backlogs: overall.backlogs, byBranch: byBranch.map((b) => ({ branch: b._id, count: b.count, avgSgpa: Math.round(b.avg * 100) / 100, top: b.top })) });
  } catch (e) { next(e); }
});

router.get('/toppers', async (req, res, next) => {
  try {
    const filter = BRANCHES.includes(req.query.branch) ? { branch: req.query.branch } : {};
    res.json({ data: await Student.find(filter, LIST_FIELDS).sort({ sgpa: -1, _id: 1 }).limit(5).lean() });
  } catch (e) { next(e); }
});

// query plan for the current filters — shows whether an index is used
router.get('/diagnostics', async (req, res, next) => {
  try {
    const filter = buildFilter(req.query); const sort = SORTS[req.query.sort] || SORTS.name;
    const plan = await Student.find(filter, LIST_FIELDS).sort(sort).limit(10).explain('executionStats');
    const stage = (s) => (s ? [s.stage, ...(s.inputStage ? stage(s.inputStage) : []), ...(s.inputStages ? s.inputStages.flatMap(stage) : [])] : []);
    const es = plan.executionStats;
    res.json({ filter, sort, plan: stage(plan.queryPlanner.winningPlan.queryPlan || plan.queryPlanner.winningPlan).join(' → '), docsExamined: es.totalDocsExamined, keysExamined: es.totalKeysExamined, returned: es.nReturned, ms: es.executionTimeMillis });
  } catch (e) { next(e); }
});

router.get('/:id', validId, async (req, res, next) => {
  try { const s = await Student.findById(req.params.id).lean(); return s ? res.json(s) : res.status(404).json({ error: 'Student not found' }); } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try { const s = await Student.create(pick(req.body)); res.status(201).location(`/api/students/${s._id}`).json(s); } catch (e) { next(e); }
});

// PATCH/PUT through .save() so validators AND the SGPA hook always run [BUG 8]
async function update(req, res, next, replace) {
  try {
    const s = await Student.findById(req.params.id);
    if (!s) return res.status(404).json({ error: 'Student not found' });
    const body = pick(req.body);
    if (replace) for (const f of FIELDS) s[f] = body[f] ?? (f === 'marks' ? [] : undefined); else Object.assign(s, body);
    await s.save();
    res.json(s);
  } catch (e) { next(e); }
}
router.put('/:id', validId, (req, res, next) => update(req, res, next, true));
router.patch('/:id', validId, (req, res, next) => update(req, res, next, false));

router.delete('/:id', validId, async (req, res, next) => {
  try { const s = await Student.findByIdAndDelete(req.params.id); return s ? res.status(204).end() : res.status(404).json({ error: 'Student not found' }); } catch (e) { next(e); }
});

export default router;
