import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { q, one } from '../db.js';
import { wrap, bad, notFound } from '../middleware/errors.js';
import { auth, role } from '../middleware/auth.js';
import { getSettings, invalidateSettings, SETTING_RULES } from '../services/settings.js';
import { audit, notify } from '../services/notify.js';

const r = Router();
r.use(auth, role('admin'));
// ---- Foydalanuvchilar ----
r.get('/users', wrap(async (req, res) => {
  const { q: s, status } = req.query; const p = []; const w = ["u.status<>'deleted'"];
  if (s) { p.push(`%${s}%`); w.push(`(u.name ILIKE $${p.length} OR u.email ILIKE $${p.length} OR u.phone ILIKE $${p.length} OR c.name ILIKE $${p.length})`); }
  if (status) { p.push(status); w.push(`u.status=$${p.length}`); }
  res.json({ items: (await q(`SELECT u.id,u.name,u.email,u.phone,u.roles,u.status,u.verified,u.rating,u.created_at,c.name AS company FROM users u LEFT JOIN companies c ON c.id=u.company_id WHERE ${w.join(' AND ')} ORDER BY u.created_at DESC LIMIT 200`, p)).rows });
}));
/** Vaqtinchalik parol: admin foydalanuvchiga telefon orqali aytadi, u kirgach profilda almashtiradi */
r.post('/users/:id/temp-password', wrap(async (req, res) => {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
  const pw = Array.from({ length: 6 }, () => abc[crypto.randomInt(abc.length)]).join('') + crypto.randomInt(10, 100);
  const u = await one("UPDATE users SET password_hash=$2, failed_logins=0, locked_until=NULL WHERE id=$1 AND status<>'deleted' RETURNING id,name", [req.params.id, await bcrypt.hash(pw, 10)]);
  if (!u) throw notFound('Foydalanuvchi topilmadi');
  await notify(null, u.id, 'Parolingiz tiklandi', "Administrator vaqtinchalik parol berdi. Kirgandan keyin Sozlamalar → Xavfsizlik bo'limida almashtiring", 'renter-settings');
  await audit(null, req.user.id, 'temp_password', 'user', u.id);
  res.json({ ok: true, password: pw });
}));
r.patch('/users/:id', wrap(async (req, res) => {
  const d = z.object({ status: z.enum(['active', 'review', 'watch', 'blocked']).optional(), verified: z.boolean().optional(), roles: z.array(z.enum(['renter', 'owner', 'admin'])).min(1).optional() }).parse(req.body);
  if (req.params.id === req.user.id && (d.status === 'blocked' || (d.roles && !d.roles.includes('admin')))) throw bad("O'zingizni bloklay yoki admin rolini olib tashlay olmaysiz");
  const u = await one('UPDATE users SET status=COALESCE($2,status), verified=COALESCE($3,verified), roles=COALESCE($4,roles) WHERE id=$1 RETURNING id,name,status,verified,roles', [req.params.id, d.status ?? null, d.verified ?? null, d.roles ?? null]);
  if (!u) throw notFound();
  await audit(null, req.user.id, 'user.update', 'user', u.id, d);
  if (d.verified) await notify(null, u.id, 'Hujjatlaringiz tasdiqlandi', 'Endi texnika ijaraga bera olasiz va yirik buyurtma qila olasiz');
  res.json({ user: u });
}));
// ---- Moderatsiya navbati ----
r.get('/moderation', wrap(async (req, res) => res.json({ items: (await q("SELECT e.id,e.name,e.category_id,e.created_at,u.name AS owner FROM equipment e JOIN users u ON u.id=e.owner_id WHERE e.status='review' ORDER BY e.created_at")).rows })));
// ---- Nizolar ----
r.get('/disputes', wrap(async (req, res) => res.json({ items: (await q("SELECT o.*, e.name AS equipment_name FROM orders o JOIN equipment e ON e.id=o.equipment_id WHERE o.status='disputed' ORDER BY o.updated_at")).rows })));
// ---- Sozlamalar (algoritmlar shu qiymatlar bilan ishlaydi) ----
r.get('/settings', wrap(async (req, res) => res.json({ settings: await getSettings(), rules: SETTING_RULES })));
r.put('/settings', wrap(async (req, res) => {
  const body = z.record(z.any()).parse(req.body); const changed = {};
  for (const [k, v] of Object.entries(body)) {
    if (k === 'maint') { changed[k] = !!v; continue; }
    if (k === 'promoCode') { if (!/^[A-Z0-9]{3,20}$/.test(String(v))) throw bad('Promokod 3–20 ta lotin harf/raqam'); changed[k] = String(v); continue; }
    const rule = SETTING_RULES[k]; if (!rule) throw bad(`Noma'lum sozlama: ${k}`);
    const n = Number(v); if (!Number.isFinite(n) || n < rule[0] || n > rule[1]) throw bad(`${k}: ${rule[0]}…${rule[1]} oralig'ida bo'lsin`);
    changed[k] = n;
  }
  for (const [k, v] of Object.entries(changed)) await q('INSERT INTO settings(key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()', [k, JSON.stringify(v)]);
  invalidateSettings(); await audit(null, req.user.id, 'settings.update', 'settings', null, changed);
  res.json({ settings: await getSettings() });
}));
// ---- Toifa maydonlari ----
r.post('/categories/:id/fields', wrap(async (req, res) => {
  const { label } = z.object({ label: z.string().trim().min(2).max(80) }).parse(req.body);
  res.status(201).json({ field: await one('INSERT INTO spec_fields(category_id,label,sort) VALUES ($1,$2,(SELECT COALESCE(max(sort),0)+1 FROM spec_fields WHERE category_id=$1)) RETURNING *', [req.params.id, label]) });
}));
r.delete('/fields/:id', wrap(async (req, res) => { await q('DELETE FROM spec_fields WHERE id=$1', [+req.params.id]); res.json({ ok: true }); }));
// ---- Sharhlar va sug'urta ----
r.patch('/reviews/:id', wrap(async (req, res) => {
  const { hidden } = z.object({ hidden: z.boolean() }).parse(req.body);
  const rv = await one('UPDATE reviews SET hidden=$2 WHERE id=$1 RETURNING *', [+req.params.id, hidden]); if (!rv) throw notFound();
  await q('UPDATE users SET rating=(SELECT round(avg(stars)::numeric,2) FROM reviews WHERE target_user_id=$1 AND NOT hidden) WHERE id=$1', [rv.target_user_id]);
  res.json({ review: rv });
}));
r.patch('/claims/:id', wrap(async (req, res) => {
  const { status } = z.object({ status: z.enum(['review', 'docs', 'paid', 'rejected']) }).parse(req.body);
  res.json({ item: await one('UPDATE insurance_claims SET status=$2 WHERE id=$1 RETURNING *', [+req.params.id, status]) });
}));
// ---- Moliya va jurnal ----
r.get('/pay-disputes', wrap(async (req, res) => {
  const rows = (await q(`SELECT o.id, o.total, o.deposit, o.status, o.pay_dispute, o.project, e.name AS equipment_name, ru.name AS renter_name, ru.phone AS renter_phone, ou.name AS owner_name, ou.phone AS owner_phone,
    (SELECT json_agg(json_build_object('id',p.id,'amount',p.amount,'method',p.method,'status',p.status,'note',p.note,'proof',p.proof_url,'at',p.created_at) ORDER BY p.created_at) FROM payments p WHERE p.order_id=o.id AND p.kind IN ('payment','extra')) AS payments
    FROM orders o JOIN equipment e ON e.id=o.equipment_id JOIN users ru ON ru.id=o.renter_id JOIN users ou ON ou.id=o.owner_id WHERE o.pay_dispute IS NOT NULL ORDER BY o.updated_at DESC`)).rows;
  res.json({ items: rows });
}));
r.get('/payments', wrap(async (req, res) => {
  const p = []; let w = 'TRUE'; if (req.query.kind) { p.push(req.query.kind); w = 'kind=$1'; }
  const rows = (await q(`SELECT * FROM payments WHERE ${w} ORDER BY created_at DESC LIMIT 500`, p)).rows;
  const sum = (await q('SELECT kind, status, sum(amount)::bigint AS total, count(*)::int AS n FROM payments GROUP BY kind, status')).rows;
  res.json({ items: rows, summary: sum });
}));
r.get('/audit', wrap(async (req, res) => res.json({ items: (await q('SELECT a.*, u.name AS actor FROM audit_log a LEFT JOIN users u ON u.id=a.actor_id ORDER BY at DESC LIMIT 300')).rows })));
export default r;
