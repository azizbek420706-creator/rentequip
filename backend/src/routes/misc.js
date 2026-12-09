import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { q, one } from '../db.js';
import { wrap, bad, notFound, forbidden } from '../middleware/errors.js';
import { auth, role } from '../middleware/auth.js';
import { config } from '../config.js';
import { notify } from '../services/notify.js';
import { todayISO } from '../domain/dates.js';

export const users = Router();
fs.mkdirSync(config.uploadDir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({ destination: config.uploadDir, filename: (req, f, cb) => cb(null, crypto.randomUUID() + (path.extname(f.originalname).toLowerCase().match(/^\.(jpe?g|png|webp)$/) ? path.extname(f.originalname).toLowerCase() : '.jpg')) }),
  limits: { fileSize: 8 * 1024 * 1024, files: 12 },
  fileFilter: (req, f, cb) => cb(/^image\/(jpeg|png|webp)$/.test(f.mimetype) ? null : Object.assign(new Error('Faqat JPG, PNG yoki WEBP rasm'), { status: 400 }), true)
});
const urlOf = f => `${config.publicUrl}/uploads/${f.filename}`;
// Profil rasmi
users.post('/me/avatar', auth, upload.single('avatar'), wrap(async (req, res) => {
  if (!req.file) throw bad('Rasm tanlanmagan');
  const u = await one('UPDATE users SET avatar_url=$2 WHERE id=$1 RETURNING avatar_url', [req.user.id, urlOf(req.file)]);
  res.json({ avatar: u.avatar_url });
}));
users.delete('/me/avatar', auth, wrap(async (req, res) => { await q('UPDATE users SET avatar_url=NULL WHERE id=$1', [req.user.id]); res.json({ ok: true }); }));
// Uskuna rasmlari, dalolatnoma fotolari, hujjatlar
users.post('/uploads', auth, upload.array('files', 12), wrap(async (req, res) => { if (!req.files?.length) throw bad('Fayl tanlanmagan'); res.status(201).json({ urls: req.files.map(urlOf) }); }));
// Ijaraga beruvchining to'lov qabul qilish usullari (ijarachiga buyurtma tasdiqlangach ko'rsatiladi)
const payInfoSchema = z.object({ cash: z.boolean().default(true), card: z.string().trim().max(40).default(''), cardName: z.string().trim().max(80).default(''), bank: z.string().trim().max(300).default('') });
users.get('/me/pay-info', auth, wrap(async (req, res) => res.json({ payInfo: (await one('SELECT pay_info FROM users WHERE id=$1', [req.user.id])).pay_info })));
users.put('/me/pay-info', auth, wrap(async (req, res) => {
  const d = payInfoSchema.parse(req.body || {});
  if (!d.cash && !d.card && !d.bank) throw bad("Kamida bitta to'lov usulini belgilang");
  if (d.card && !/^[\d ]{16,23}$/.test(d.card)) throw bad("Karta raqami 16 ta raqamdan iborat bo'lsin");
  res.json({ payInfo: (await one('UPDATE users SET pay_info=$2 WHERE id=$1 RETURNING pay_info', [req.user.id, JSON.stringify(d)])).pay_info });
}));
users.get('/:id', wrap(async (req, res) => {
  const u = await one('SELECT u.id,u.name,u.avatar_url,u.verified,u.rating,u.rating_count,u.created_at,c.name AS company FROM users u LEFT JOIN companies c ON c.id=u.company_id WHERE u.id=$1 AND u.status<>$2', [req.params.id, 'deleted']);
  if (!u) throw notFound(); res.json({ user: u });
}));
users.get('/me/favorites', auth, wrap(async (req, res) => res.json({ items: (await q('SELECT equipment_id FROM favorites WHERE user_id=$1', [req.user.id])).rows.map(r => r.equipment_id) })));
users.put('/me/favorites/:eq', auth, wrap(async (req, res) => { await q('INSERT INTO favorites VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user.id, +req.params.eq]); res.json({ ok: true }); }));
users.delete('/me/favorites/:eq', auth, wrap(async (req, res) => { await q('DELETE FROM favorites WHERE user_id=$1 AND equipment_id=$2', [req.user.id, +req.params.eq]); res.json({ ok: true }); }));
users.post('/me/saved-searches', auth, wrap(async (req, res) => {
  const d = z.object({ label: z.string().min(1).max(200), filters: z.record(z.any()) }).parse(req.body);
  res.status(201).json({ item: await one('INSERT INTO saved_searches(user_id,label,filters) VALUES ($1,$2,$3) RETURNING *', [req.user.id, d.label, JSON.stringify(d.filters)]) });
}));

// ---- Bildirishnomalar ----
export const notifications = Router();
notifications.use(auth);
notifications.get('/', wrap(async (req, res) => {
  const rows = (await q('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100', [req.user.id])).rows;
  res.json({ unread: rows.filter(r => !r.read).length, items: rows });
}));
notifications.post('/read', wrap(async (req, res) => {
  const { ids } = z.object({ ids: z.array(z.coerce.number()).optional() }).parse(req.body || {});
  if (ids?.length) await q('UPDATE notifications SET read=true WHERE user_id=$1 AND id = ANY($2)', [req.user.id, ids]);
  else await q('UPDATE notifications SET read=true WHERE user_id=$1', [req.user.id]);
  res.json({ ok: true });
}));

// ---- So'rovlar va takliflar ----
export const requests = Router();
requests.use(auth);
requests.get('/', wrap(async (req, res) => {
  const mine = req.role === 'renter';
  const rows = (await q(`SELECT r.*, (SELECT json_agg(json_build_object('id',o.id,'equipmentId',o.equipment_id,'name',e.name,'priceDay',o.price_day,'note',o.note,'createdAt',o.created_at) ORDER BY o.created_at) FROM offers o JOIN equipment e ON e.id=o.equipment_id WHERE o.request_id=r.id) AS offers
    FROM requests r WHERE ${mine ? 'r.renter_id=$1' : "r.status='open' AND r.start_date >= CURRENT_DATE AND r.renter_id<>$1"} ORDER BY r.created_at DESC LIMIT 100`, [req.user.id])).rows;
  res.json({ items: rows.map(r => ({ ...r, offers: r.offers || [] })) });
}));
requests.post('/', role('renter'), wrap(async (req, res) => {
  const d = z.object({ categoryId: z.string(), body: z.string().trim().min(5), startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), days: z.coerce.number().int().min(1).max(365), address: z.string().min(3), budget: z.coerce.number().int().min(0).optional() }).parse(req.body);
  if (d.startDate < todayISO()) throw bad("Boshlanish sanasi o'tib ketgan");
  const r = await one('INSERT INTO requests(renter_id,category_id,body,start_date,days,address,budget) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *', [req.user.id, d.categoryId, d.body, d.startDate, d.days, d.address, d.budget ?? null]);
  const owners = (await q("SELECT DISTINCT owner_id FROM equipment WHERE category_id=$1 AND status IN ('active','rented')", [d.categoryId])).rows.map(x => x.owner_id);
  await notify(null, owners, "Yangi so'rov", d.body.slice(0, 120), `request/${r.id}`);
  res.status(201).json({ item: r });
}));
requests.post('/:id/offers', role('owner'), wrap(async (req, res) => {
  const d = z.object({ equipmentId: z.coerce.number().int(), priceDay: z.coerce.number().int().positive(), note: z.string().max(500).optional() }).parse(req.body);
  const r = await one("SELECT * FROM requests WHERE id=$1 AND status='open'", [+req.params.id]); if (!r) throw notFound("So'rov yopilgan yoki topilmadi");
  const e = await one('SELECT * FROM equipment WHERE id=$1', [d.equipmentId]);
  if (!e || e.owner_id !== req.user.id) throw forbidden('Faqat o\'z uskunangizni taklif qila olasiz');
  if (e.category_id !== r.category_id) throw bad("Uskuna so'rov toifasiga mos emas");
  const o = await one('INSERT INTO offers(request_id,equipment_id,owner_id,price_day,note) VALUES ($1,$2,$3,$4,$5) RETURNING *', [r.id, e.id, req.user.id, d.priceDay, d.note || null]);
  await notify(null, r.renter_id, `So'rov #${r.id}: yangi taklif`, `${e.name} — ${d.priceDay} so'm/kun`, `request/${r.id}`);
  res.status(201).json({ item: o });
}));
requests.post('/:id/close', role('renter'), wrap(async (req, res) => { await q("UPDATE requests SET status='closed' WHERE id=$1 AND renter_id=$2", [+req.params.id, req.user.id]); res.json({ ok: true }); }));
