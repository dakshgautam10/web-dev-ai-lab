// /api/complaints — students see and raise their own; the warden sees all and updates status
import { Router } from 'express';
import mongoose from 'mongoose';
import Complaint, { CATEGORIES, STATUSES, PRIORITIES } from '../models/Complaint.js';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
const validId = (req, res, next) => (mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ error: 'Invalid complaint id' }));

router.get('/meta', (_req, res) => res.json({ categories: CATEGORIES, statuses: STATUSES, priorities: PRIORITIES }));

// list: student → own complaints only; warden → all (with filters)
router.get('/', async (req, res, next) => {
  try {
    const filter = req.user.role === 'warden' ? {} : { student: req.user._id };
    if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    const data = await Complaint.find(filter).sort({ createdAt: -1 }).limit(100).populate('student', 'name room').lean();
    res.json({ data });
  } catch (e) { next(e); }
});

// stats for the warden dashboard
router.get('/stats', requireRole('warden'), async (_req, res, next) => {
  try {
    const [byStatus, byCategory] = await Promise.all([
      Complaint.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Complaint.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }, { $sort: { n: -1 } }]),
    ]);
    res.json({ byStatus: Object.fromEntries(byStatus.map((r) => [r._id, r.n])), byCategory });
  } catch (e) { next(e); }
});

// students raise complaints
router.post('/', requireRole('student'), async (req, res, next) => {
  try {
    const { title, category, description, priority } = req.body || {};
    const c = await Complaint.create({ title, category, description, priority, room: req.user.room || 'N/A', student: req.user._id, history: [{ status: 'open', note: 'Complaint raised', by: req.user.name }] });
    res.status(201).location(`/api/complaints/${c._id}`).json(c);
  } catch (e) { next(e); }
});

// warden updates status + note
router.patch('/:id/status', validId, requireRole('warden'), async (req, res, next) => {
  try {
    const { status, note = '' } = req.body || {};
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Validation failed', details: { status: `Status must be one of ${STATUSES.join(', ')}` } });
    const c = await Complaint.findById(req.params.id);
    if (!c) return res.status(404).json({ error: 'Complaint not found' });
    c.status = status; c.wardenNote = String(note).slice(0, 200);
    c.history.push({ status, note: c.wardenNote, by: req.user.name });
    await c.save();
    res.json(c);
  } catch (e) { next(e); }
});

// delete: a student can withdraw their own OPEN complaint; the warden can delete any
router.delete('/:id', validId, async (req, res, next) => {
  try {
    const c = await Complaint.findById(req.params.id);
    if (!c) return res.status(404).json({ error: 'Complaint not found' });
    const own = String(c.student) === String(req.user._id);
    if (req.user.role !== 'warden' && !(own && c.status === 'open')) return res.status(403).json({ error: 'You can only withdraw your own open complaints' });
    await c.deleteOne();
    res.status(204).end();
  } catch (e) { next(e); }
});

// warden: list of students with complaint counts
router.get('/students', requireRole('warden'), async (_req, res, next) => {
  try {
    const counts = await Complaint.aggregate([{ $group: { _id: '$student', total: { $sum: 1 }, open: { $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] } } } }]);
    const map = new Map(counts.map((c) => [String(c._id), c]));
    const users = await User.find({ role: 'student' }).sort({ name: 1 });
    res.json({ data: users.map((u) => ({ ...u.toSafeJSON(), total: map.get(String(u._id))?.total || 0, open: map.get(String(u._id))?.open || 0 })) });
  } catch (e) { next(e); }
});

export default router;
