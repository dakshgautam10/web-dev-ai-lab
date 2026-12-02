// /api/items — full CRUD for lost & found items
import { Router } from 'express';
import mongoose from 'mongoose';
import Item, { CATEGORIES, TYPES, STATUSES } from '../models/Item.js';

const router = Router();
const FIELDS = ['title', 'type', 'category', 'description', 'location', 'date', 'contactName', 'contact', 'status'];
const SORTS = { newest: { date: -1, _id: -1 }, oldest: { date: 1, _id: 1 }, title: { title: 1, _id: 1 } };
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pick = (body = {}) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
const validId = (req, res, next) => (mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ error: 'Invalid item id' }));

// READ (list) — GET /api/items?search=&type=&category=&status=&sort=&page=&limit=
router.get('/', async (req, res, next) => {
  try {
    const { search = '', type, category, status, sort = 'newest' } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 9));
    const filter = {};
    if (TYPES.includes(type)) filter.type = type;
    if (CATEGORIES.includes(category)) filter.category = category;
    if (STATUSES.includes(status)) filter.status = status;
    if (String(search).trim()) {
      const rx = new RegExp(escapeRx(String(search).trim().slice(0, 60)), 'i');
      filter.$or = [{ title: rx }, { location: rx }, { description: rx }];
    }
    const [data, total] = await Promise.all([
      Item.find(filter).sort(SORTS[sort] || SORTS.newest).skip((page - 1) * limit).limit(limit).lean(),
      Item.countDocuments(filter),
    ]);
    res.json({ data, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (e) { next(e); }
});

// summary numbers for the header cards
router.get('/summary', async (_req, res, next) => {
  try {
    const rows = await Item.aggregate([{ $group: { _id: { type: '$type', status: '$status' }, n: { $sum: 1 } } }]);
    const get = (t, s) => rows.filter((r) => (!t || r._id.type === t) && (!s || r._id.status === s)).reduce((a, r) => a + r.n, 0);
    res.json({ total: get(), lost: get('lost', 'open'), found: get('found', 'open'), returned: get(null, 'returned'), categories: CATEGORIES });
  } catch (e) { next(e); }
});

// READ (one)
router.get('/:id', validId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).lean();
    if (!item) return res.status(404).json({ error: 'Item not found' });
    res.json(item);
  } catch (e) { next(e); }
});

// CREATE — 201 + Location header
router.post('/', async (req, res, next) => {
  try {
    const item = await Item.create({ ...pick(req.body), status: 'open' });
    res.status(201).location(`/api/items/${item._id}`).json(item);
  } catch (e) { next(e); }
});

// UPDATE (full) — every field replaced, createdAt kept
router.put('/:id', validId, async (req, res, next) => {
  try {
    const old = await Item.findById(req.params.id);
    if (!old) return res.status(404).json({ error: 'Item not found' });
    const body = pick(req.body);
    for (const f of FIELDS) old[f] = body[f] ?? (f === 'status' ? old.status : f === 'description' ? '' : undefined);
    await old.save();
    res.json(old);
  } catch (e) { next(e); }
});

// UPDATE (partial) — e.g. { status: "returned" }
router.patch('/:id', validId, async (req, res, next) => {
  try {
    const item = await Item.findByIdAndUpdate(req.params.id, pick(req.body), { new: true, runValidators: true });
    if (!item) return res.status(404).json({ error: 'Item not found' });
    res.json(item);
  } catch (e) { next(e); }
});

// DELETE — 204 No Content
router.delete('/:id', validId, async (req, res, next) => {
  try {
    const item = await Item.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found' });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
