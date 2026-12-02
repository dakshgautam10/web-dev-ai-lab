// /api/tx, /api/budgets, /api/summary, /api/insights — every query is limited to the logged-in user
import { Router } from 'express';
import mongoose from 'mongoose';
import { Tx, Budget, Insight, EXPENSE_CATS, INCOME_CATS, MONTH_RX } from '../models/Finance.js';
import { requireAuth } from '../middleware/auth.js';
import { generate, pickProvider } from '../lib/ai.js';
import { insightPrompt, demoInsight } from '../lib/insights.js';

const router = Router();
// login required only for the finance routes, so unknown /api paths still answer 404
router.use(['/meta', '/tx', '/budgets', '/summary', '/insights'], requireAuth);
const thisMonth = () => new Date().toISOString().slice(0, 7);
const monthRange = (m) => { const [y, mo] = m.split('-').map(Number); return { $gte: new Date(Date.UTC(y, mo - 1, 1)), $lt: new Date(Date.UTC(y, mo, 1)) }; };
const monthOf = (req) => (MONTH_RX.test(req.query.month || '') ? req.query.month : thisMonth());
const pickTx = (b = {}) => Object.fromEntries(['type', 'amount', 'category', 'note', 'date'].filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));
// own document or 404 — never reveal that someone else's id exists
const own = (Model) => async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const doc = await Model.findOne({ _id: req.params.id, owner: req.user._id });
  if (!doc) return res.status(404).json({ error: 'Not found' });
  req.doc = doc; next();
};

router.get('/meta', (_req, res) => res.json({ expense: EXPENSE_CATS, income: INCOME_CATS }));

// ---------- transactions ----------
router.get('/tx', async (req, res, next) => {
  try {
    const filter = { owner: req.user._id, date: monthRange(monthOf(req)) };
    if (['income', 'expense'].includes(req.query.type)) filter.type = req.query.type;
    if (req.query.category) filter.category = String(req.query.category);
    if (req.query.search?.trim()) filter.note = new RegExp(req.query.search.trim().slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    res.json({ data: await Tx.find(filter).sort({ date: -1, _id: -1 }).limit(300).lean() });
  } catch (e) { next(e); }
});
router.post('/tx', async (req, res, next) => {
  try { const t = await Tx.create({ ...pickTx(req.body), owner: req.user._id }); res.status(201).json(t); } catch (e) { next(e); }
});
router.put('/tx/:id', own(Tx), async (req, res, next) => {
  try { Object.assign(req.doc, pickTx(req.body)); await req.doc.save(); res.json(req.doc); } catch (e) { next(e); }
});
router.delete('/tx/:id', own(Tx), async (req, res, next) => {
  try { await req.doc.deleteOne(); res.status(204).end(); } catch (e) { next(e); }
});

// ---------- budgets (one limit per category per month; PUT = upsert) ----------
router.get('/budgets', async (req, res, next) => {
  try { res.json({ data: await Budget.find({ owner: req.user._id, month: monthOf(req) }).sort({ category: 1 }).lean() }); } catch (e) { next(e); }
});
router.put('/budgets', async (req, res, next) => {
  try {
    const { month, category, limit } = req.body || {};
    if (!MONTH_RX.test(month || '')) return res.status(400).json({ error: 'Validation failed', details: { month: 'month looks like 2026-12' } });
    const b = await Budget.findOneAndUpdate({ owner: req.user._id, month, category }, { limit }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
    res.json(b);
  } catch (e) { next(e); }
});
router.delete('/budgets/:id', own(Budget), async (req, res, next) => {
  try { await req.doc.deleteOne(); res.status(204).end(); } catch (e) { next(e); }
});

// ---------- summary for the dashboard (all maths inside MongoDB) ----------
export async function monthSummary(userId, month) {
  const match = { owner: new mongoose.Types.ObjectId(String(userId)), date: monthRange(month) };
  const [totals, byCat, daily, budgets, count] = await Promise.all([
    Tx.aggregate([{ $match: match }, { $group: { _id: '$type', total: { $sum: '$amount' } } }]),
    Tx.aggregate([{ $match: { ...match, type: 'expense' } }, { $group: { _id: '$category', total: { $sum: '$amount' }, n: { $sum: 1 } } }, { $sort: { total: -1 } }]),
    Tx.aggregate([{ $match: { ...match, type: 'expense' } }, { $group: { _id: { $dayOfMonth: '$date' }, total: { $sum: '$amount' } } }, { $sort: { _id: 1 } }]),
    Budget.find({ owner: match.owner, month }).lean(),
    Tx.countDocuments(match),
  ]);
  const income = totals.find((t) => t._id === 'income')?.total || 0;
  const expense = totals.find((t) => t._id === 'expense')?.total || 0;
  const spent = Object.fromEntries(byCat.map((c) => [c._id, c.total]));
  return {
    month, count, income, expense, balance: income - expense,
    savingsRate: income ? Math.round(((income - expense) / income) * 100) : 0,
    byCategory: byCat.map((c) => ({ category: c._id, total: c.total, n: c.n })),
    daily: daily.map((d) => ({ day: d._id, total: d.total })),
    budgets: budgets.map((b) => ({ id: b._id, category: b.category, limit: b.limit, spent: spent[b.category] || 0, pct: Math.round(((spent[b.category] || 0) / b.limit) * 100) })),
  };
}
router.get('/summary', async (req, res, next) => {
  try { res.json(await monthSummary(req.user._id, monthOf(req))); } catch (e) { next(e); }
});

// ---------- AI insights: 6 per user per 10 minutes ----------
const aiHits = new Map();
function aiLimit(req, res, next) {
  const k = String(req.user._id); const now = Date.now(); const list = (aiHits.get(k) || []).filter((t) => now - t < 600_000);
  if (list.length >= 6) return res.status(429).json({ error: 'AI limit reached — try again in a few minutes' });
  list.push(now); aiHits.set(k, list); next();
}
router.get('/insights', async (req, res, next) => {
  try { res.json({ data: await Insight.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(10).lean() }); } catch (e) { next(e); }
});
router.post('/insights', aiLimit, async (req, res) => {
  const month = MONTH_RX.test(req.body?.month || '') ? req.body.month : thisMonth();
  try {
    const s = await monthSummary(req.user._id, month);
    if (!s.count) return res.status(400).json({ error: 'Add some transactions for this month first' });
    // only totals go to the AI — never notes, emails or ids
    const { system, user } = insightPrompt(s, req.user.name.split(' ')[0]);
    const r = await generate({ provider: pickProvider(), system, messages: [{ role: 'user', content: user }], maxTokens: 700, demo: () => demoInsight(s) });
    const saved = await Insight.create({ owner: req.user._id, month, text: r.text, provider: r.provider, model: r.model, demo: r.demo });
    res.status(201).json(saved);
  } catch (e) { res.status(e.status || 502).json({ error: e.message }); }
});
router.delete('/insights/:id', own(Insight), async (req, res) => { await req.doc.deleteOne(); res.status(204).end(); });

export default router;
