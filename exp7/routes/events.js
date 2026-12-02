// /api/events — RESTful resource for college events
import { Router } from 'express';
import mongoose from 'mongoose';
import Event, { CATEGORIES } from '../models/Event.js';

const router = Router();
const FIELDS = ['title', 'club', 'category', 'venue', 'startsAt', 'seats', 'fee', 'tags'];
const SORTS = { date: { startsAt: 1, _id: 1 }, '-date': { startsAt: -1, _id: -1 }, fee: { fee: 1, _id: 1 }, seats: { seats: -1, _id: 1 }, title: { title: 1, _id: 1 } };
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pick = (b = {}) => Object.fromEntries(FIELDS.filter((f) => b[f] !== undefined).map((f) => [f, b[f]]));
const toJson = (doc) => doc.toJSON();
const validId = (req, res, next) => (mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ error: 'Invalid event id' }));

// GET /api/events?search=&category=&upcoming=&free=&maxFee=&sort=&page=&limit=
router.get('/', async (req, res, next) => {
  try {
    const q = req.query; const details = {};
    const page = q.page === undefined ? 1 : Number(q.page);
    const limit = q.limit === undefined ? 10 : Number(q.limit);
    if (!Number.isInteger(page) || page < 1) details.page = 'page must be a positive integer';
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) details.limit = 'limit must be an integer from 1 to 50';
    if (q.category !== undefined && !CATEGORIES.includes(q.category)) details.category = `category must be one of ${CATEGORIES.join(', ')}`;
    if (q.sort !== undefined && !SORTS[q.sort]) details.sort = `sort must be one of ${Object.keys(SORTS).join(', ')}`;
    if (q.maxFee !== undefined && (Number.isNaN(Number(q.maxFee)) || Number(q.maxFee) < 0)) details.maxFee = 'maxFee must be a number ≥ 0';
    if (q.upcoming !== undefined && !['true', 'false'].includes(q.upcoming)) details.upcoming = 'upcoming must be true or false';
    if (Object.keys(details).length) return res.status(400).json({ error: 'Invalid query parameters', details });

    const filter = {};
    if (q.category) filter.category = q.category;
    if (q.upcoming === 'true') filter.startsAt = { $gte: new Date() };
    if (q.free === 'true') filter.fee = 0; else if (q.maxFee !== undefined) filter.fee = { $lte: Number(q.maxFee) };
    if (q.search?.trim()) { const rx = new RegExp(escapeRx(q.search.trim().slice(0, 60)), 'i'); filter.$or = [{ title: rx }, { club: rx }, { tags: rx }]; }
    const [docs, total] = await Promise.all([
      Event.find(filter).sort(SORTS[q.sort || 'date']).skip((page - 1) * limit).limit(limit),
      Event.countDocuments(filter),
    ]);
    res.json({ data: docs.map(toJson), meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (e) { next(e); }
});

router.get('/:id', validId, async (req, res, next) => {
  try { const ev = await Event.findById(req.params.id); return ev ? res.json(toJson(ev)) : res.status(404).json({ error: 'Event not found' }); } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try { const ev = await Event.create(pick(req.body)); res.status(201).location(`/api/events/${ev._id}`).json(toJson(ev)); } catch (e) { next(e); }
});

router.put('/:id', validId, async (req, res, next) => {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ error: 'Event not found' });
    const b = pick(req.body);
    // full replace: missing optional fields go back to their defaults
    for (const f of FIELDS) ev[f] = b[f] ?? (f === 'fee' ? 0 : f === 'tags' ? [] : undefined);
    if (ev.seats < ev.registered) return res.status(409).json({ error: `seats cannot go below the ${ev.registered} students already registered` });
    await ev.save(); res.json(toJson(ev));
  } catch (e) { next(e); }
});

router.patch('/:id', validId, async (req, res, next) => {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ error: 'Event not found' });
    Object.assign(ev, pick(req.body));
    if (ev.seats < ev.registered) return res.status(409).json({ error: `seats cannot go below the ${ev.registered} students already registered` });
    await ev.save(); res.json(toJson(ev));
  } catch (e) { next(e); }
});

// POST /api/events/:id/register — book one seat atomically; 409 when full, 410 when the event is over
router.post('/:id/register', validId, async (req, res, next) => {
  try {
    const ev = await Event.findById(req.params.id).lean();
    if (!ev) return res.status(404).json({ error: 'Event not found' });
    if (new Date(ev.startsAt) < new Date()) return res.status(410).json({ error: 'This event has already started' });
    const updated = await Event.findOneAndUpdate({ _id: ev._id, $expr: { $lt: ['$registered', '$seats'] } }, { $inc: { registered: 1 } }, { new: true });
    if (!updated) return res.status(409).json({ error: 'Event is full' });
    res.json({ message: 'Seat booked', seatsLeft: updated.seatsLeft, event: toJson(updated) });
  } catch (e) { next(e); }
});

router.delete('/:id', validId, async (req, res, next) => {
  try { const ev = await Event.findByIdAndDelete(req.params.id); return ev ? res.status(204).end() : res.status(404).json({ error: 'Event not found' }); } catch (e) { next(e); }
});

export default router;
