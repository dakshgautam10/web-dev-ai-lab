// /api/v1/students — the FIRST version, kept on purpose to show the debugging process.
// It is only mounted when DEBUG_V1=true. Every bug here is caught by tests/api.test.mjs
// and fixed in routes/students.js (see DEBUG_LOG.md).
import { Router } from 'express';
import Student from '../models/Student.js';

const router = Router();
// v1 sends every error straight back as a 500 with the raw message and stack (BUG 2, BUG 3)
const fail = (res, e) => res.status(500).json({ error: e.message, stack: e.stack?.split('\n').slice(0, 3) });

router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;              // BUG 6: no upper limit
    const filter = {};
    if (req.query.branch) filter.branch = req.query.branch;
    if (req.query.search) filter.name = new RegExp(req.query.search, 'i'); // BUG 4: raw user input in a RegExp
    const sort = req.query.sort ? { [req.query.sort]: 1 } : { name: 1 };     // BUG 6: any field accepted
    const data = await Student.find(filter).sort(sort).skip(page * limit).limit(limit); // BUG 7: page 1 skips the first page
    const total = await Student.countDocuments(filter);
    res.json({ data, meta: { page, limit, total } });
  } catch (e) { fail(res, e); }
});

router.get('/:id', async (req, res) => {                       // BUG 2: no id check → CastError 500
  try { res.json(await Student.findById(req.params.id)); } catch (e) { fail(res, e); }
});

router.get('/stats', async (_req, res) => {                    // BUG 5: never reached, "/:id" matches first
  try {
    const all = await Student.find();                                 // loads every student into Node.js
    const avg = all.reduce((a, s) => a + s.sgpa, 0) / (all.length || 1);
    res.json({ total: all.length, avgSgpa: avg });
  } catch (e) { fail(res, e); }
});

router.post('/', async (req, res) => {
  try {
    // BUG 1: "SGPA" = average of totals ÷ 10 — ignores credits and grade points
    const marks = req.body.marks || [];
    const doc = new Student(req.body);
    await doc.save();
    doc.sgpa = marks.length ? marks.reduce((a, m) => a + m.internal + m.external, 0) / marks.length / 10 : 0;
    await Student.updateOne({ _id: doc._id }, { sgpa: doc.sgpa });
    res.status(201).json(doc);
  } catch (e) { fail(res, e); }                                            // BUG 3: duplicate roll no → 500
});

router.patch('/:id', async (req, res) => {
  try { res.json(await Student.findByIdAndUpdate(req.params.id, req.body, { new: true })); } // BUG 8: validators skipped
  catch (e) { fail(res, e); }
});

router.delete('/:id', async (req, res) => {
  try { await Student.findByIdAndDelete(req.params.id); res.status(204).end(); } catch (e) { fail(res, e); }
});

export default router;
