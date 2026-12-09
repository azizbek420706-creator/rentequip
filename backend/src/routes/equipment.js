import { Router } from 'express';
import { z } from 'zod';
import { q, one, tx } from '../db.js';
import { wrap, bad, forbidden, notFound, conflict } from '../middleware/errors.js';
import { auth, role } from '../middleware/auth.js';
import { getSettings } from '../services/settings.js';
import { audit, notify } from '../services/notify.js';
import { quote } from '../domain/pricing.js';
import { todayISO, addDays, daysInclusive } from '../domain/dates.js';
import { ACTIVE_STATUSES } from '../domain/orderMachine.js';

const r = Router();
const ISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Sana YYYY-MM-DD');
const STATUS_UZ = { draft: 'Qoralama', review: 'Tekshiruvda', active: 'Faol', rented: 'Ijarada', repair: "Ta'mirda", inactive: 'Faol emas', rejected: 'Rad etilgan', deleted: "O'chirilgan" };

/** Frontend kutgan shaklga o'tkazish (js/data.js dagi ITEMS bilan bir xil maydonlar) */
export function toFront(e, blocks = [], today = todayISO()) {
  const off = d => daysInclusive(today, d) - 1;
  const img = (e.photos[0] || '').match(/img\/(\w+)\.jpg$/)?.[1] || 'exc';
  return { id: e.id, n: e.name, cat: e.category_id, sub: e.sub, type: e.type, brand: e.brand, model: e.model, y: e.year, cond: e.condition,
    city: e.city, area: e.area, km: e.km ?? 0, x: e.map_x || 0, yy: e.map_y || 0, ph: e.price_hour, pd: e.price_day, op: e.operator_price,
    opReq: +e.operator_required, opIn: +e.operator_included, ops: [], del: e.delivery_per_km, delMin: e.delivery_min, self: +e.self_pickup, ins: +e.insured,
    dep: e.deposit, r: e.rating || 0, rv: e.reviews_count, rent: e.rentals_count, img, minD: e.min_days, minH: e.price_hour ? e.min_hours : 0,
    cap: e.capacity_t, pow: e.power_kw, added: Math.max(0, -off(e.created_at.toISOString().slice(0, 10))), sp: e.specs, svc: [], promo: e.promo_pct,
    ownerId: e.owner_id, photos: e.photos || [], photo: /^(https?:)?\/\/|^\/uploads\//.test(e.photos?.[0] || '') ? e.photos[0] : '', lat: e.lat != null ? +e.lat : undefined, lng: e.lng != null ? +e.lng : undefined,
    st: STATUS_UZ[e.status], owner: { n: e.owner_name, v: e.owner_verified ? 1 : 0, fast: 1, r: e.owner_rating || 0, c: e.owner_rentals || 0, since: new Date(e.owner_since).getFullYear() },
    b: blocks.map(b => [off(b.from), daysInclusive(b.from, b.to), { pending: 'p', hold: 'p', booked: 'r', manual: 'm' }[b.kind], b.order_id || 0]) };
}
const SELECT = `SELECT e.*, u.name AS owner_name, u.verified AS owner_verified, u.rating AS owner_rating, u.created_at AS owner_since,
  (SELECT count(*)::int FROM orders o WHERE o.owner_id=e.owner_id AND o.status='completed') AS owner_rentals FROM equipment e JOIN users u ON u.id=e.owner_id`;
async function blocksFor(ids) {
  if (!ids.length) return {};
  const rows = (await q(`SELECT equipment_id, lower(period) AS from, (upper(period) - 1) AS to, kind, order_id FROM blocks
    WHERE equipment_id = ANY($1) AND upper(period) > CURRENT_DATE AND (kind <> 'hold' OR expires_at > now()) ORDER BY lower(period)`, [ids])).rows;
  const m = {}; for (const b of rows) (m[b.equipment_id] ||= []).push({ ...b, from: b.from, to: b.to }); return m;
}

// ---- Ro'yxat va filtrlash (spec 9-bo'lim) ----
const listQ = z.object({
  q: z.string().optional(), category: z.string().optional(), sub: z.string().optional(), type: z.string().optional(), city: z.string().optional(),
  from: ISO.optional(), to: ISO.optional(), priceType: z.enum(['day', 'hour']).default('day'), priceMin: z.coerce.number().optional(), priceMax: z.coerce.number().optional(),
  operator: z.coerce.boolean().optional(), delivery: z.coerce.boolean().optional(), insured: z.coerce.boolean().optional(), ratingMin: z.coerce.number().optional(),
  yearMin: z.coerce.number().optional(), capMin: z.coerce.number().optional(), powMin: z.coerce.number().optional(),
  sort: z.enum(['pop', 'cheap', 'exp', 'rate', 'new']).default('pop'), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(24),
  owner: z.string().optional(), format: z.enum(['api', 'frontend']).default('api')
});
r.get('/', wrap(async (req, res) => {
  const f = listQ.parse(req.query); const w = ["e.status IN ('active','rented')"], p = [];
  const add = (sql, v) => { p.push(v); w.push(sql.replaceAll('?', '$' + p.length)); };
  if (f.q) add("(e.name ILIKE ? OR e.brand ILIKE ? OR e.model ILIKE ? OR e.sub ILIKE ?)", `%${f.q}%`);
  if (f.category) add('e.category_id = ?', f.category);
  if (f.sub) add('e.sub = ?', f.sub);
  if (f.type) add('e.type = ?', f.type);
  if (f.city) add('e.city = ?', f.city);
  const col = f.priceType === 'hour' ? 'e.price_hour' : 'e.price_day';
  if (f.priceType === 'hour' && (f.priceMin || f.priceMax)) w.push('e.price_hour > 0');
  if (f.priceMin) add(`${col} >= ?`, f.priceMin);
  if (f.priceMax) add(`${col} <= ?`, f.priceMax);
  if (f.operator) w.push('(e.operator_price > 0 OR e.operator_included)');
  if (f.delivery) w.push('(e.delivery_per_km > 0 OR e.delivery_min > 0)');
  if (f.insured) w.push('e.insured');
  if (f.ratingMin) add('COALESCE(e.rating,0) >= ?', f.ratingMin);
  if (f.yearMin) add('e.year >= ?', f.yearMin);
  if (f.capMin) add('e.capacity_t >= ?', f.capMin);
  if (f.powMin) add('e.power_kw >= ?', f.powMin);
  if (f.owner) add('e.owner_id = ?', f.owner);
  if (f.from && f.to) { if (f.to < f.from) throw bad('Tugash sanasi boshlanishdan oldin'); p.push(f.from, addDays(f.to, 1));
    w.push(`NOT EXISTS (SELECT 1 FROM blocks b WHERE b.equipment_id=e.id AND b.period && daterange($${p.length - 1}::date,$${p.length}::date) AND (b.kind<>'hold' OR b.expires_at > now()))`); }
  const order = { pop: 'e.rentals_count DESC', cheap: `${col} ASC`, exp: `${col} DESC`, rate: 'e.rating DESC NULLS LAST', new: 'e.created_at DESC' }[f.sort];
  const where = w.join(' AND ');
  const total = (await one(`SELECT count(*)::int AS n FROM equipment e WHERE ${where}`, p)).n;
  p.push(f.limit, (f.page - 1) * f.limit);
  const rows = (await q(`${SELECT} WHERE ${where} ORDER BY ${order}, e.id LIMIT $${p.length - 1} OFFSET $${p.length}`, p)).rows;
  if (f.format === 'frontend') { const bl = await blocksFor(rows.map(x => x.id)); return res.json({ total, items: rows.map(x => toFront(x, bl[x.id] || [])) }); }
  res.json({ total, page: f.page, items: rows });
}));

// Egasining o'z uskunalari (barcha holatda); administrator uchun — faol bo'lmagan barcha e'lonlar (moderatsiya)
r.get('/mine', auth, role('owner', 'admin'), wrap(async (req, res) => {
  const rows = (await q(`${SELECT} WHERE e.status <> 'deleted' AND ${req.role === 'admin' ? "e.status NOT IN ('active','rented')" : 'e.owner_id=$1'} ORDER BY e.created_at DESC`, req.role === 'admin' ? [] : [req.user.id])).rows;
  const bl = await blocksFor(rows.map(x => x.id));
  res.json({ items: rows.map(x => ({ ...toFront(x, bl[x.id] || []), reject: x.reject_reason || '' })) });
}));
r.get('/:id', wrap(async (req, res) => {
  const e = await one(`${SELECT} WHERE e.id=$1`, [+req.params.id]);
  if (!e || e.status === 'deleted') throw notFound('Uskuna topilmadi');
  const bl = await blocksFor([e.id]);
  res.json({ item: e, blocks: bl[e.id] || [], front: toFront(e, bl[e.id] || []) });
}));

// ---- Narx kalkulyatori ----
const quoteSchema = z.object({ mode: z.enum(['day', 'hour', 'month']).default('day'), start: ISO, end: ISO.optional(), months: z.coerce.number().int().min(1).max(24).optional(),
  startTime: z.string().optional(), endTime: z.string().optional(), operator: z.boolean().optional(), delivery: z.enum(['self', 'owner', 'partner']).optional(),
  km: z.coerce.number().min(0).max(2000).optional(), insurance: z.enum(['none', 'basic', 'ext']).default('none'), promo: z.string().max(40).optional() });
export async function quoteFor(e, body) {
  const c = quoteSchema.parse(body); if (c.mode !== 'month' && !c.end) throw bad('Tugash sanasi kerak');
  c.insurance = 'none'; c.promo = undefined; if (c.delivery === 'partner') throw bad("Faqat o'zi olib ketish yoki egasi yetkazishi mumkin");
  return quote(e, c, await getSettings(), todayISO());
}
r.post('/:id/quote', wrap(async (req, res) => {
  const e = await one('SELECT * FROM equipment WHERE id=$1', [+req.params.id]); if (!e) throw notFound();
  const qt = await quoteFor(e, req.body);
  const busy = await one(`SELECT 1 FROM blocks WHERE equipment_id=$1 AND period && daterange($2::date, $3::date) AND (kind<>'hold' OR expires_at > now()) LIMIT 1`, [e.id, qt.start, addDays(qt.end, 1)]);
  if (busy) qt.errors.push("Tanlangan sanalarda uskuna band");
  res.json(qt);
}));

// ---- Sanalarni to'lovgacha band qilish (holdM daqiqa) ----
r.post('/:id/hold', auth, role('renter'), wrap(async (req, res) => {
  const { start, end } = z.object({ start: ISO, end: ISO }).parse(req.body); const s = await getSettings();
  if (end < start) throw bad("Sanalar noto'g'ri");
  const h = await tx(async db => {
    await db.query("DELETE FROM blocks WHERE equipment_id=$1 AND kind='hold' AND (expires_at <= now() OR user_id=$2)", [+req.params.id, req.user.id]);
    return (await db.query(`INSERT INTO blocks(equipment_id,period,kind,user_id,expires_at) VALUES ($1, daterange($2::date,$3::date), 'hold', $4, now() + ($5 || ' minutes')::interval) RETURNING id, expires_at`,
      [+req.params.id, start, addDays(end, 1), req.user.id, String(s.holdM)])).rows[0];
  });
  res.status(201).json({ holdId: h.id, expiresAt: h.expires_at });
}));

// ---- Egasi: uskuna yaratish/tahrirlash (spec 4.1) ----
const eqSchema = z.object({
  name: z.string().trim().min(3), category_id: z.string(), sub: z.string().min(2), type: z.string().default(''), brand: z.string().min(1), model: z.string().min(1),
  year: z.coerce.number().int().min(1970).max(2100), condition: z.enum(["A'lo", 'Yaxshi', 'Qoniqarli']).default('Yaxshi'), city: z.string().min(2), area: z.string().default(''),
  lat: z.number().optional(), lng: z.number().optional(), price_hour: z.coerce.number().int().min(0).default(0), price_day: z.coerce.number().int().positive(),
  min_days: z.coerce.number().int().min(1).default(1), min_hours: z.coerce.number().int().min(0).default(4), operator_price: z.coerce.number().int().min(0).default(0),
  operator_required: z.boolean().default(false), operator_included: z.boolean().default(false), delivery_per_km: z.coerce.number().int().min(0).default(0),
  delivery_min: z.coerce.number().int().min(0).default(0), self_pickup: z.boolean().default(false), insured: z.boolean().default(false), insurance_policy: z.any().optional(),
  deposit: z.coerce.number().int().min(0).default(0), promo_pct: z.coerce.number().int().min(0).max(50).default(0), capacity_t: z.coerce.number().min(0).default(0), power_kw: z.coerce.number().min(0).default(0),
  specs: z.record(z.string()).default({}), photos: z.array(z.string()).min(3, 'Kamida 3 ta rasm kerak'), draft: z.boolean().optional()
});
r.post('/', auth, role('owner', 'admin'), wrap(async (req, res) => {
  const d = eqSchema.parse(req.body);
  const status = d.draft ? 'draft' : 'review';
  const cols = ['owner_id', 'category_id', 'sub', 'type', 'name', 'brand', 'model', 'year', 'condition', 'status', 'city', 'area', 'lat', 'lng', 'price_hour', 'price_day', 'min_days', 'min_hours', 'operator_price', 'operator_required', 'operator_included', 'delivery_per_km', 'delivery_min', 'self_pickup', 'insured', 'insurance_policy', 'deposit', 'capacity_t', 'power_kw', 'specs', 'photos'];
  const vals = [req.user.id, d.category_id, d.sub, d.type, d.name, d.brand, d.model, d.year, d.condition, status, d.city, d.area, d.lat ?? null, d.lng ?? null, d.price_hour, d.price_day, d.min_days, d.min_hours, d.operator_price, d.operator_required, d.operator_included, d.delivery_per_km, d.delivery_min, d.self_pickup, d.insured, d.insurance_policy ? JSON.stringify(d.insurance_policy) : null, d.deposit, d.capacity_t, d.power_kw, JSON.stringify(d.specs), d.photos];
  const e = await one(`INSERT INTO equipment(${cols}) VALUES (${cols.map((_, i) => '$' + (i + 1))}) RETURNING *`, vals);
  await audit(null, req.user.id, 'equipment.create', 'equipment', e.id);
  res.status(201).json({ item: e });
}));
async function ownEq(req) {
  const e = await one('SELECT * FROM equipment WHERE id=$1', [+req.params.id]); if (!e || e.status === 'deleted') throw notFound('Uskuna topilmadi');
  if (req.role !== 'admin' && e.owner_id !== req.user.id) throw forbidden('Bu uskuna sizga tegishli emas'); return e;
}
// Tahrirlash istalgan vaqtda mumkin; buyurtmalar narxi o'zgarmaydi, chunki har bir buyurtma o'z narx hisobini (pricing) saqlaydi.
r.patch('/:id', auth, role('owner', 'admin'), wrap(async (req, res) => {
  const e = await ownEq(req); const d = eqSchema.partial().omit({ draft: true }).parse(req.body);
  const keys = Object.keys(d); if (!keys.length) return res.json({ item: e });
  const sets = keys.map((k, i) => `${k}=$${i + 2}`), vals = keys.map(k => (k === 'specs' || k === 'insurance_policy') ? JSON.stringify(d[k]) : d[k]);
  const u = await one(`UPDATE equipment SET ${sets}, updated_at=now() WHERE id=$1 RETURNING *`, [e.id, ...vals]);
  res.json({ item: u, note: 'Tasdiqlangan buyurtmalar narxi o\'zgarmaydi' });
}));
// Holatlar: Qoralama → Tekshiruvda → Faol → Ijarada / Ta'mirda / Faol emas
const OWNER_STATUS = { draft: ['review'], review: ['draft'], active: ['repair', 'inactive'], rented: ['repair', 'inactive'], repair: ['active', 'inactive'], inactive: ['active', 'repair'], rejected: ['review'] };
r.patch('/:id/status', auth, role('owner', 'admin'), wrap(async (req, res) => {
  const e = await ownEq(req); const { status } = z.object({ status: z.enum(['draft', 'review', 'active', 'repair', 'inactive']) }).parse(req.body);
  if (req.role !== 'admin' && !(OWNER_STATUS[e.status] || []).includes(status)) throw bad(`«${STATUS_UZ[e.status]}» holatidan «${STATUS_UZ[status]}» ga o'tib bo'lmaydi`);
  const u = await one('UPDATE equipment SET status=$2, updated_at=now() WHERE id=$1 RETURNING *', [e.id, status]);
  res.json({ item: u });
}));
// Faol buyurtmasi bor uskunani o'chirib bo'lmaydi, faqat «Faol emas» qilinadi
r.delete('/:id', auth, role('owner', 'admin'), wrap(async (req, res) => {
  const e = await ownEq(req);
  const act = await one('SELECT count(*)::int AS n FROM orders WHERE equipment_id=$1 AND status = ANY($2)', [e.id, ACTIVE_STATUSES]);
  if (act.n) throw conflict(`Faol buyurtma bor (${act.n} ta) — o'chirib bo'lmaydi. Holatni «Faol emas» qiling`);
  await q("UPDATE equipment SET status='deleted', updated_at=now() WHERE id=$1", [e.id]);
  await q("DELETE FROM blocks WHERE equipment_id=$1 AND kind='manual'", [e.id]);
  res.json({ ok: true });
}));

// ---- Bandlik kalendari (spec 4.2) ----
r.get('/:id/calendar', wrap(async (req, res) => {
  const from = req.query.from || todayISO(), to = req.query.to || addDays(from, 60);
  const rows = (await q(`SELECT id, lower(period) AS from, upper(period)-1 AS to, kind, order_id FROM blocks WHERE equipment_id=$1 AND period && daterange($2::date,$3::date) AND (kind<>'hold' OR expires_at>now()) ORDER BY lower(period)`, [+req.params.id, from, addDays(to, 1)])).rows;
  res.json({ from, to, blocks: rows });
}));
// Egasi kunlarni qo'lda yopadi (ta'mir, o'z ishi, boshqa kanal)
r.post('/:id/blocks', auth, role('owner', 'admin'), wrap(async (req, res) => {
  const e = await ownEq(req); const { from, to } = z.object({ from: ISO, to: ISO }).parse(req.body);
  if (to < from) throw bad("Sanalar noto'g'ri");
  const b = await one(`INSERT INTO blocks(equipment_id, period, kind, user_id) VALUES ($1, daterange($2::date,$3::date), 'manual', $4) RETURNING id`, [e.id, from, addDays(to, 1), req.user.id]);
  res.status(201).json({ id: b.id });
}));
r.delete('/:id/blocks/:blockId', auth, role('owner', 'admin'), wrap(async (req, res) => {
  const e = await ownEq(req);
  const d = await q("DELETE FROM blocks WHERE id=$1 AND equipment_id=$2 AND kind='manual'", [+req.params.blockId, e.id]);
  if (!d.rowCount) throw bad("Faqat qo'lda yopilgan kunlarni ochish mumkin — buyurtmadagi kunlarni emas");
  res.json({ ok: true });
}));

// ---- Moderatsiya (spec 12) ----
r.post('/:id/moderate', auth, role('admin'), wrap(async (req, res) => {
  const { decision, reason } = z.object({ decision: z.enum(['approve', 'reject']), reason: z.string().optional() }).parse(req.body);
  const e = await one('SELECT * FROM equipment WHERE id=$1', [+req.params.id]); if (!e) throw notFound();
  if (e.status !== 'review') throw bad("Faqat «Tekshiruvda» holatidagi e'lonlar moderatsiya qilinadi");
  if (decision === 'reject' && !reason) throw bad('Rad etish sababini yozing');
  const u = await one('UPDATE equipment SET status=$2, reject_reason=$3, updated_at=now() WHERE id=$1 RETURNING *', [e.id, decision === 'approve' ? 'active' : 'rejected', reason || null]);
  await notify(null, e.owner_id, decision === 'approve' ? "E'lon tasdiqlandi" : "E'lon rad etildi", decision === 'approve' ? e.name : `${e.name}: ${reason}`, `equipment/${e.id}`);
  await audit(null, req.user.id, 'equipment.' + decision, 'equipment', e.id, { reason });
  res.json({ item: u });
}));
export default r;
