import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { q, one, tx } from '../db.js';
import { wrap, bad, forbidden, notFound, conflict } from '../middleware/errors.js';
import { auth, role } from '../middleware/auth.js';
import { getSettings } from '../services/settings.js';
import { notify, audit } from '../services/notify.js';
import { quote } from '../domain/pricing.js';
import { canTransition, STATUS_UZ } from '../domain/orderMachine.js';
import { cancellationRefund, depositRefundDate, clampClaim } from '../domain/refunds.js';
import { todayISO, addDays, daysInclusive } from '../domain/dates.js';
import { quoteFor } from './equipment.js';

const r = Router();
r.use(auth);
const ISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const EQ_SNAPSHOT = ['price_day', 'price_hour', 'min_days', 'min_hours', 'operator_price', 'operator_required', 'operator_included', 'delivery_per_km', 'delivery_min', 'self_pickup', 'deposit', 'promo_pct', 'category_id'];
const pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
const view = o => ({ ...o, statusUz: STATUS_UZ[o.status], due: o.total - o.paid });

// ---- Buyurtma berish (spec 5.3) ----
const createSchema = z.object({ equipmentId: z.coerce.number().int(), holdId: z.coerce.number().int().optional(),
  address: z.string().trim().min(3, 'Manzilni kiriting'), project: z.string().trim().min(2, 'Loyiha nomini kiriting'), window: z.string().default('09:00–12:00'),
  payer: z.string().optional(), operatorName: z.string().optional(), agree: z.literal(true, { errorMap: () => ({ message: 'Ijara shartlariga rozilikni belgilang' }) }) }).passthrough();
r.post('/', role('renter'), wrap(async (req, res) => {
  const d = createSchema.parse(req.body); const s = await getSettings();
  if (s.maint) throw conflict("Platformada texnik ishlar — yangi buyurtmalar vaqtincha qabul qilinmaydi");
  const e = await one('SELECT * FROM equipment WHERE id=$1', [d.equipmentId]);
  if (!e || !['active', 'rented'].includes(e.status)) throw notFound('Uskuna mavjud emas yoki faol emas');
  if (e.owner_id === req.user.id) throw bad("O'z uskunangizni ijaraga ololmaysiz");
  const qt = await quoteFor(e, req.body);
  if (qt.errors.length) throw bad(qt.errors[0], { errors: qt.errors });
  const order = await tx(async db => {
    await db.query("DELETE FROM blocks WHERE equipment_id=$1 AND kind='hold' AND (expires_at <= now() OR (user_id=$2 AND ($3::bigint IS NULL OR id=$3)))", [e.id, req.user.id, d.holdId ?? null]);
    const o = (await db.query(`INSERT INTO orders(equipment_id,renter_id,owner_id,status,mode,start_date,end_date,start_time,end_time,operator,operator_name,delivery_type,delivery_km,insurance,address,project,delivery_window,payer,pricing,total,deposit,agreed_at,reply_deadline)
      VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20, now(), now() + ($21 || ' hours')::interval) RETURNING *`,
      [e.id, req.user.id, e.owner_id, qt.mode, qt.start, qt.end, req.body.startTime || null, req.body.endTime || null, !!(req.body.operator || e.operator_required), d.operatorName || null, qt.deliveryType, +req.body.km || 0, 'none',
       d.address, d.project, d.window, d.payer || null, JSON.stringify({ ...qt, eq: pick(e, EQ_SNAPSHOT), promoCode: req.body.promo || null }), qt.total, qt.deposit, String(s.replyH)])).rows[0];
    // bazadagi EXCLUDE cheklovi kesishgan bronni rad etadi -> 409
    await db.query(`INSERT INTO blocks(equipment_id, period, kind, order_id, user_id) VALUES ($1, daterange($2::date,$3::date), 'pending', $4, $5)`, [e.id, qt.start, addDays(qt.end, 1), o.id, req.user.id]);
    await db.query('INSERT INTO order_history(order_id,status,note,actor_id) VALUES ($1,$2,$3,$4)', [o.id, 'pending', 'Buyurtma yuborildi', req.user.id]);
    await notify(db, e.owner_id, `Yangi buyurtma #${o.id}`, `${e.name}: ${qt.start} — ${qt.end}. ${s.replyH} soat ichida javob bering`, `order/${o.id}`);
    return o;
  });
  res.status(201).json({ order: view(order) });
}));

r.get('/', wrap(async (req, res) => {
  const st = req.query.status ? String(req.query.status).split(',') : null;
  const by = req.role === 'admin' ? 'TRUE' : req.role === 'owner' ? 'o.owner_id=$1' : 'o.renter_id=$1';
  const p = req.role === 'admin' ? [] : [req.user.id];
  let sql = `SELECT o.*, e.name AS equipment_name, ru.name AS renter_name, ou.name AS owner_name FROM orders o JOIN equipment e ON e.id=o.equipment_id JOIN users ru ON ru.id=o.renter_id JOIN users ou ON ou.id=o.owner_id WHERE ${by}`;
  if (st) { p.push(st); sql += ` AND o.status = ANY($${p.length})`; }
  sql += ' ORDER BY o.created_at DESC LIMIT 200';
  res.json({ items: (await q(sql, p)).rows.map(view) });
}));

async function loadFor(req, db, forUpdate) {
  const o = (await (db || { query: q }).query(`SELECT * FROM orders WHERE id=$1 ${forUpdate ? 'FOR UPDATE' : ''}`, [+req.params.id])).rows[0];
  if (!o) throw notFound('Buyurtma topilmadi');
  const actor = req.role === 'admin' ? 'admin' : o.renter_id === req.user.id ? 'renter' : o.owner_id === req.user.id ? 'owner' : null;
  if (!actor) throw forbidden();
  return { o, actor };
}
r.get('/:id', wrap(async (req, res) => {
  const { o, actor } = await loadFor(req);
  const [e, hist, pays, acts, contract, rev, parties] = await Promise.all([
    one('SELECT id,name,brand,model,photos,price_day FROM equipment WHERE id=$1', [o.equipment_id]),
    q('SELECT status,note,at FROM order_history WHERE order_id=$1 ORDER BY at', [o.id]),
    q('SELECT id,kind,amount,method,status,note,proof_url,due_date,created_at,decided_at FROM payments WHERE order_id=$1 ORDER BY created_at', [o.id]),
    q('SELECT kind,moto_hours,fuel,defects,photos,hash,created_at FROM acts WHERE order_id=$1', [o.id]),
    one('SELECT number,body,signed_renter_at,signed_owner_at FROM contracts WHERE order_id=$1', [o.id]),
    q('SELECT author_id FROM reviews WHERE order_id=$1', [o.id]),
    q('SELECT id,name,phone,pay_info FROM users WHERE id = ANY($1)', [[o.renter_id, o.owner_id]])
  ]);
  // Kontaktlar buyurtma tasdiqlanguncha ikkinchi tomonga ko'rsatilmaydi (spec 13)
  const open = !['pending', 'rejected'].includes(o.status) || actor === 'admin';
  const people = parties.rows.map(p => ({ id: p.id, name: p.name, phone: open ? p.phone : null }));
  const ow = parties.rows.find(p => p.id === o.owner_id);
  const ownerPayInfo = open && ow ? ow.pay_info : null; // to'lov qayerga qilinishi
  res.json({ order: { ...view(o), address: open || actor === 'renter' ? o.address : null }, actor, equipment: e, history: hist.rows, payments: pays.rows, acts: acts.rows, contract, reviewed: rev.rows.some(x => x.author_id === req.user.id), people, ownerPayInfo, due: Math.max(0, o.total - o.paid) + (o.deposit_paid ? 0 : o.deposit) });
}));

/** Umumiy amal bajaruvchi: qulflash, holat mashinasini tekshirish, effekt, tarix, bildirishnoma */
function action(name, fn) {
  return wrap(async (req, res) => {
    const s = await getSettings();
    const result = await tx(async db => {
      const { o, actor } = await loadFor(req, db, true);
      const t = canTransition(o.status, name, actor); if (!t.ok) throw t.forbidden ? forbidden(t.error) : bad(t.error);
      const e = (await db.query('SELECT * FROM equipment WHERE id=$1', [o.equipment_id])).rows[0];
      const out = (await fn({ db, o, e, s, actor, req })) || {};
      const to = out.status || t.to;
      const patch = { ...out.patch, status: to };
      const keys = Object.keys(patch);
      const u = (await db.query(`UPDATE orders SET ${keys.map((k, i) => `${k}=$${i + 2}`)}, updated_at=now() WHERE id=$1 RETURNING *`, [o.id, ...keys.map(k => patch[k])])).rows[0];
      await db.query('INSERT INTO order_history(order_id,status,note,actor_id) VALUES ($1,$2,$3,$4)', [o.id, to, out.note || name, req.user.id]);
      const other = actor === 'renter' ? o.owner_id : actor === 'owner' ? o.renter_id : [o.renter_id, o.owner_id];
      await notify(db, out.notifyBoth ? [o.renter_id, o.owner_id] : other, `#${o.id}: ${out.title || STATUS_UZ[to]}`, out.note || e.name, `order/${o.id}`);
      if (out.audit) await audit(db, req.user.id, 'order.' + name, 'order', o.id, out.audit);
      return { order: view(u), ...(out.extra || {}) };
    });
    res.json(result);
  });
}
const actSchema = z.object({ motoHours: z.string().min(1, 'Moto-soat kerak'), fuel: z.string().optional(), defects: z.string().optional(), photos: z.array(z.string()).min(1, 'Kamida bitta foto'), signedOwner: z.literal(true, { errorMap: () => ({ message: 'Egasi tasdiqlashi kerak' }) }), signedRenter: z.literal(true, { errorMap: () => ({ message: 'Ijarachi tasdiqlashi kerak' }) }) });
const actHash = (o, kind, d) => crypto.createHash('sha256').update(JSON.stringify({ order: o.id, kind, ...d, at: new Date().toISOString() })).digest('hex').slice(0, 16).toUpperCase();

r.post('/:id/accept', action('accept', async ({ db, o, e }) => {
  const busy = (await db.query("UPDATE blocks SET kind='booked' WHERE order_id=$1 RETURNING id", [o.id])).rowCount;
  if (!busy) throw conflict('Buyurtma sanalari topilmadi');
  const body = `Ijaraga beruvchi uskunani ${o.start_date} dan ${o.end_date} gacha beradi. Ijara haqi ${o.total} so'm, garov ${o.deposit} so'm. To'lov ijarachi tomonidan to'g'ridan-to'g'ri ijaraga beruvchiga amalga oshiriladi (naqd, karta yoki bank o'tkazmasi); ijaraga beruvchi to'lov olinganini platformada tasdiqlaydi.`;
  await db.query('INSERT INTO contracts(order_id, number, body, signed_renter_at, signed_owner_at) VALUES ($1,$2,$3,$4,now()) ON CONFLICT DO NOTHING', [o.id, `RE-${o.id}`, body, o.agreed_at || o.created_at]);
  return { title: 'Tasdiqlandi — to\'lov kutilmoqda', note: `${e.name}: shartnoma tuzildi. To'lov turini tanlab ijaraga beruvchiga to'lang` };
}));
r.post('/:id/reject', action('reject', async ({ db, o, req }) => {
  const { reason } = z.object({ reason: z.string().min(2, 'Sabab kerak') }).parse(req.body);
  await db.query('DELETE FROM blocks WHERE order_id=$1', [o.id]);
  return { note: `Rad etildi: ${reason}` };
}));
r.post('/:id/cancel', action('cancel', async ({ db, o, e, s, req, actor }) => {
  const pr = o.pricing.eq?.price_day ?? e.price_day;
  const rf = cancellationRefund({ paid: o.paid, startDate: o.start_date, startTime: o.start_time, priceDay: pr }, s);
  if (rf.refund > 0) await db.query("INSERT INTO payments(order_id,kind,amount,status) VALUES ($1,'refund',$2,'scheduled')", [o.id, rf.refund]);
  if (o.deposit_paid) await db.query("INSERT INTO payments(order_id,kind,amount,status) VALUES ($1,'deposit_refund',$2,'scheduled')", [o.id, o.deposit]);
  await db.query('DELETE FROM blocks WHERE order_id=$1', [o.id]);
  return { note: `Bekor qilindi (${actor})${o.paid ? `: ijaraga beruvchi qaytaradi ${rf.refund} so'm${o.deposit_paid ? ` + garov ${o.deposit} so'm` : ''}, ushlab qolinadi ${rf.keep} so'm` : ''}`, extra: { refund: rf }, notifyBoth: true, audit: rf };
}));
// To'lov platformadan o'tmaydi: ijarachi to'lov turini tanlab ijaraga beruvchiga to'laydi va qayd etadi,
// ijaraga beruvchi pul kelganini tasdiqlaydi yoki rad etadi.
export const PAY_METHODS = { cash: 'Naqd pul', card: "Karta orqali o'tkazma", bank: "Bank o'tkazmasi" };
const dueOf = o => Math.max(0, o.total - o.paid) + (o.deposit_paid ? 0 : o.deposit);
r.post('/:id/pay', action('pay', async ({ db, o, req }) => {
  const d = z.object({ method: z.enum(['cash', 'card', 'bank'], { errorMap: () => ({ message: "To'lov turini tanlang" }) }), note: z.string().max(300).optional(), proof: z.string().max(500).optional() }).parse(req.body || {});
  if (d.method !== 'cash' && !d.proof) throw bad("Karta yoki bank o'tkazmasi uchun chek (to'lov skrinshoti) suratini yuklang");
  if (o.pay_dispute) throw bad("To'lov nizosi hal qilinmaguncha yangi to'lov qayd etib bo'lmaydi");
  if ((await db.query("SELECT 1 FROM payments WHERE order_id=$1 AND status='review'", [o.id])).rowCount) throw bad("Oldingi to'lov hali tasdiqlanmagan");
  const amount = dueOf(o); if (amount <= 0) throw bad("To'lanadigan summa yo'q");
  await db.query("INSERT INTO payments(order_id,kind,amount,method,status,note,proof_url) VALUES ($1,$2,$3,$4,'review',$5,$6)", [o.id, o.status === 'active' ? 'extra' : 'payment', amount, d.method, d.note || null, d.proof || null]);
  return { status: o.status === 'active' ? 'active' : 'payment_review', title: "To'lov qayd etildi — tasdiq kutilmoqda", note: `${PAY_METHODS[d.method]}: ${amount} so'm${d.proof ? ' (chek biriktirildi)' : ''}. Ijaraga beruvchi pul kelganini tasdiqlaydi` };
}));
r.post('/:id/confirm-payment', action('confirm_payment', async ({ db, o, req }) => {
  const p = (await db.query("SELECT * FROM payments WHERE order_id=$1 AND status='review' ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [o.id])).rows[0];
  if (!p) throw bad("Tasdiqlanadigan to'lov yo'q");
  await db.query("UPDATE payments SET status='succeeded', decided_by=$2, decided_at=now() WHERE id=$1", [p.id, req.user.id]);
  return { status: o.status === 'active' ? 'active' : 'paid', patch: { paid: o.total, deposit_paid: true, pay_dispute: null }, title: "To'lov tasdiqlandi", note: `Ijaraga beruvchi ${p.amount} so'm olinganini tasdiqladi` };
}));
r.post('/:id/reject-payment', action('reject_payment', async ({ db, o, req }) => {
  const { reason } = z.object({ reason: z.string().trim().min(2, 'Sababni yozing') }).parse(req.body || {});
  const p = (await db.query("SELECT * FROM payments WHERE order_id=$1 AND status='review' ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [o.id])).rows[0];
  if (!p) throw bad("Tasdiqlanadigan to'lov yo'q");
  await db.query("UPDATE payments SET status='rejected', decided_by=$2, decided_at=now(), note=coalesce(note||' · ','')||$3 WHERE id=$1", [p.id, req.user.id, 'Rad: ' + reason]);
  return { status: o.status === 'active' ? 'active' : 'awaiting_payment', patch: { pay_dispute: null }, title: "To'lov tasdiqlanmadi", note: `Pul kelmagan: ${reason}. Qayta to'lab, qayd eting` };
}));
// To'lov nizosi: ijarachi «to'ladim» deydi, ega «kelmadi» deydi (yoki javob bermaydi) — administrator dalil asosida hal qiladi.
const adminIds = async db => (await db.query("SELECT id FROM users WHERE 'admin' = ANY(roles) AND status<>'deleted'")).rows.map(x => x.id);
r.post('/:id/dispute-payment', action('dispute_pay', async ({ db, o, req }) => {
  const { note } = z.object({ note: z.string().trim().min(5, "Nima bo'lganini yozing (kamida 5 belgi)").max(500) }).parse(req.body || {});
  if (o.pay_dispute) throw bad("To'lov nizosi allaqachon ochilgan — administrator ko'rib chiqmoqda");
  const p = (await db.query("SELECT * FROM payments WHERE order_id=$1 AND status='rejected' ORDER BY created_at DESC LIMIT 1 FOR UPDATE", [o.id])).rows[0];
  if (!p) throw bad("Nizo ochish uchun avval ega to'lovni rad etgan bo'lishi kerak");
  if (!p.proof_url && p.method !== 'cash') throw bad('Chek suratisiz nizo ochib bo\'lmaydi');
  await db.query("UPDATE payments SET status='disputed' WHERE id=$1", [p.id]);
  await notify(db, await adminIds(db), `To'lov nizosi #${o.id}`, `Ijarachi: ${note}`, `order/${o.id}`);
  return { status: o.status, patch: { pay_dispute: JSON.stringify({ at: new Date().toISOString(), by: 'renter', note, paymentId: p.id }) }, title: "To'lov nizosi ochildi", note: `Ijarachi to'lov rad etilganiga rozi emas: ${note}. Administrator dalillarni ko'rib chiqadi`, notifyBoth: true };
}));
r.post('/:id/escalate-payment', action('escalate_pay', async ({ db, o, s, req }) => {
  if (o.pay_dispute) throw bad("Administrator allaqachon xabardor qilingan");
  const p = (await db.query("SELECT * FROM payments WHERE order_id=$1 AND status='review' ORDER BY created_at DESC LIMIT 1", [o.id])).rows[0];
  if (!p) throw bad("Tasdiqlanmagan to'lov yo'q");
  const hrs = (Date.now() - new Date(p.created_at)) / 36e5;
  if (hrs < s.payReviewH) throw bad(`Ega javob berishi uchun ${s.payReviewH} soat vaqt beriladi. Yana ${Math.ceil(s.payReviewH - hrs)} soatdan keyin yozishingiz mumkin`);
  await notify(db, await adminIds(db), `Ega to'lovni tasdiqlamayapti #${o.id}`, `${Math.floor(hrs)} soat javob yo'q`, `order/${o.id}`);
  return { status: o.status, patch: { pay_dispute: JSON.stringify({ at: new Date().toISOString(), by: 'renter', note: `Ega ${Math.floor(hrs)} soat javob bermadi`, paymentId: p.id }) }, title: "Administrator xabardor qilindi", note: "Ega to'lovga javob bermayapti — administrator ko'rib chiqadi", notifyBoth: true };
}));
r.post('/:id/resolve-payment', action('resolve_pay', async ({ db, o, req }) => {
  const { decision, note } = z.object({ decision: z.enum(['confirm', 'reject']), note: z.string().trim().min(3, 'Qaror sababini yozing') }).parse(req.body || {});
  if (!o.pay_dispute) throw bad("Bu buyurtmada to'lov nizosi yo'q");
  const p = (await db.query("SELECT * FROM payments WHERE id=$1 FOR UPDATE", [o.pay_dispute.paymentId])).rows[0];
  if (!p) throw bad("To'lov topilmadi");
  const live = o.status === 'active';
  if (decision === 'confirm') {
    await db.query("UPDATE payments SET status='succeeded', decided_by=$2, decided_at=now(), note=coalesce(note||' · ','')||$3 WHERE id=$1", [p.id, req.user.id, 'Admin tasdiqladi: ' + note]);
    return { status: live ? 'active' : 'paid', patch: { paid: o.total, deposit_paid: true, pay_dispute: null }, title: "To'lov administrator tomonidan tasdiqlandi", note, notifyBoth: true, audit: { decision, note, payment: p.id } };
  }
  await db.query("UPDATE payments SET status='rejected', decided_by=$2, decided_at=now(), note=coalesce(note||' · ','')||$3 WHERE id=$1", [p.id, req.user.id, 'Admin rad etdi: ' + note]);
  return { status: live ? 'active' : 'awaiting_payment', patch: { pay_dispute: null }, title: "Administrator to'lovni tasdiqlamadi", note, notifyBoth: true, audit: { decision, note, payment: p.id } };
}));
r.post('/:id/ship', action('ship', async () => ({ note: 'Texnika yo\'lga chiqdi' })));
// Topshirish: to'lov to'liq bo'lishi shart; dalolatnoma o'zgarmas; egasiga o'tkazma rejalashtiriladi
r.post('/:id/handover', action('handover', async ({ db, o, s, req }) => {
  if (o.paid < o.total) throw bad("Topshirishdan oldin to'lov to'liq bo'lishi va ijaraga beruvchi tasdiqlashi kerak");
  const d = actSchema.parse(req.body);
  await db.query('INSERT INTO acts(order_id,kind,moto_hours,fuel,defects,photos,signed_owner,signed_renter,hash,created_by) VALUES ($1,$2,$3,$4,$5,$6,true,true,$7,$8)', [o.id, 'handover', d.motoHours, d.fuel || null, d.defects || null, d.photos, actHash(o, 'handover', d), req.user.id]);
  await db.query('UPDATE equipment SET rentals_count=rentals_count+1 WHERE id=$1', [o.equipment_id]);
  return { note: 'Topshirish dalolatnomasi imzolandi — ijara boshlandi', notifyBoth: true };
}));
// Uzaytirish: keyingi kunlar bo'sh bo'lsa; narx buyurtmadagi narx bo'yicha qayta hisoblanadi
r.post('/:id/extend', action('extend', async ({ db, o, s, req }) => {
  const { days } = z.object({ days: z.coerce.number().int().min(1).max(60).default(1) }).parse(req.body || {});
  const newEnd = addDays(o.end_date, days);
  await db.query('UPDATE blocks SET period = daterange(lower(period), $2::date) WHERE order_id=$1', [o.id, addDays(newEnd, 1)]); // kesishsa EXCLUDE -> 409
  const qt = quote(o.pricing.eq, { mode: 'day', start: o.start_date, end: newEnd, operator: o.operator, delivery: o.delivery_type === 'included' ? 'self' : o.delivery_type, km: o.delivery_km, insurance: o.insurance, promo: o.pricing.promoCode }, s);
  return { status: 'active', patch: { end_date: newEnd, total: qt.total, pricing: JSON.stringify({ ...o.pricing, ...qt, eq: o.pricing.eq }) }, note: `Uzaytirildi: ${newEnd} gacha (+${qt.total - o.total} so'm)`, extra: { added: qt.total - o.total } };
}));
r.post('/:id/start-return', action('start_return', async () => ({ note: 'Qaytarish boshlandi — dalolatnomani to\'ldiring' })));
r.post('/:id/return-act', action('return_act', async ({ db, o, req }) => {
  const d = actSchema.parse(req.body);
  await db.query('INSERT INTO acts(order_id,kind,moto_hours,fuel,defects,photos,signed_owner,signed_renter,hash,created_by) VALUES ($1,$2,$3,$4,$5,$6,true,true,$7,$8)', [o.id, 'return', d.motoHours, d.fuel || null, d.defects || null, d.photos, actHash(o, 'return', d), req.user.id]);
  await db.query('DELETE FROM blocks WHERE order_id=$1', [o.id]);
  return { note: 'Qaytarish dalolatnomasi imzolandi — egasi garov bo\'yicha qaror beradi', notifyBoth: true };
}));
const needReturnAct = async (db, o) => { if (!(await db.query("SELECT 1 FROM acts WHERE order_id=$1 AND kind='return'", [o.id])).rowCount) throw bad('Avval qaytarish dalolatnomasini imzolang'); };
r.post('/:id/release-deposit', action('release_deposit', async ({ db, o, s }) => {
  await needReturnAct(db, o); if (o.claim_status === 'pending') throw bad("Da'vo ko'rib chiqilmoqda");
  const at = depositRefundDate(s);
  await db.query("INSERT INTO payments(order_id,kind,amount,status,due_date) VALUES ($1,'deposit_refund',$2,'scheduled',$3)", [o.id, o.deposit, at]);
  return { patch: { refund_at: at, completed_at: new Date() }, note: `Ijaraga beruvchi garovni (${o.deposit} so'm) ${at} gacha qaytaradi`, notifyBoth: true };
}));
r.post('/:id/claim', action('claim', async ({ db, o, req }) => {
  await needReturnAct(db, o); if (o.claim_status) throw bad("Da'vo allaqachon qo'yilgan");
  const d = z.object({ amount: z.coerce.number().positive(), reason: z.string().min(5, 'Sababni batafsil yozing') }).parse(req.body);
  const amt = clampClaim(d.amount, o.deposit);
  return { status: 'returning', patch: { claim_amount: amt, claim_reason: d.reason, claim_status: 'pending' }, note: `Zarar da'vosi: ${amt} so'm — ${d.reason}`, title: "Zarar da'vosi" };
}));
async function settleDeposit(db, o, s, withhold, note) {
  const keep = clampClaim(withhold, o.deposit), at = depositRefundDate(s);
  if (keep) await db.query("INSERT INTO payments(order_id,kind,amount) VALUES ($1,'deposit_withhold',$2)", [o.id, keep]);
  if (o.deposit - keep > 0) await db.query("INSERT INTO payments(order_id,kind,amount,status,due_date) VALUES ($1,'deposit_refund',$2,'scheduled',$3)", [o.id, o.deposit - keep, at]);
  return { patch: { refund_at: at, completed_at: new Date(), claim_amount: keep, claim_status: o.claim_status === 'disputed' ? 'resolved' : 'accepted' }, note: `${note}: ushlab qolindi ${keep}, qaytariladi ${o.deposit - keep} so'm`, notifyBoth: true };
}
r.post('/:id/accept-claim', action('accept_claim', async ({ db, o, s }) => { if (o.claim_status !== 'pending') throw bad("Kutilayotgan da'vo yo'q"); return settleDeposit(db, o, s, o.claim_amount, "Da'vo qabul qilindi"); }));
r.post('/:id/dispute', action('dispute', async ({ o, req }) => ({ patch: { claim_status: o.claim_status ? 'disputed' : null }, note: `Nizo ochildi: ${(req.body && req.body.reason) || ''}`.trim(), notifyBoth: true })));
r.post('/:id/resolve', action('resolve', async ({ db, o, s, req }) => {
  const { withhold } = z.object({ withhold: z.coerce.number().min(0) }).parse(req.body);
  return { ...(await settleDeposit(db, o, s, withhold, 'Nizo hal qilindi')), audit: { withhold } };
}));
// E-IMZO bilan imzolash (prototip: imzo vaqti saqlanadi; haqiqiy integratsiyada PKCS#7 imzo tekshiriladi)
r.post('/:id/sign', wrap(async (req, res) => {
  const { o, actor } = await loadFor(req);
  if (!['awaiting_payment', 'payment_review', 'paid', 'delivering', 'active'].includes(o.status)) throw bad('Shartnoma hali tuzilmagan yoki yopilgan');
  const col = actor === 'renter' ? 'signed_renter_at' : actor === 'owner' ? 'signed_owner_at' : null; if (!col) throw forbidden();
  const c = await one(`UPDATE contracts SET ${col}=COALESCE(${col}, now()) WHERE order_id=$1 RETURNING *`, [o.id]);
  res.json({ contract: c, inForce: !!(c.signed_renter_at && c.signed_owner_at) });
}));

// ---- Chat (spec 8) ----
r.get('/:id/messages', wrap(async (req, res) => {
  const { o } = await loadFor(req);
  await q('UPDATE messages SET read_at=now() WHERE order_id=$1 AND sender_id<>$2 AND read_at IS NULL', [o.id, req.user.id]);
  res.json({ items: (await q('SELECT id,sender_id,body,attachment_url,created_at,read_at FROM messages WHERE order_id=$1 ORDER BY created_at', [o.id])).rows });
}));
r.post('/:id/messages', wrap(async (req, res) => {
  const { o, actor } = await loadFor(req);
  const d = z.object({ body: z.string().trim().min(1).max(4000), attachment: z.string().url().optional() }).parse(req.body);
  const m = await one('INSERT INTO messages(order_id,sender_id,body,attachment_url) VALUES ($1,$2,$3,$4) RETURNING *', [o.id, req.user.id, d.body, d.attachment || null]);
  await notify(null, actor === 'renter' ? o.owner_id : o.renter_id, `#${o.id}: yangi xabar`, d.body.slice(0, 120), `order/${o.id}/chat`);
  res.status(201).json({ message: m });
}));

// ---- Baho (spec 7.1): faqat yakunlangan buyurtma, reviewD kun ichida, har tomon bir marta ----
r.post('/:id/review', wrap(async (req, res) => {
  const { o, actor } = await loadFor(req); const s = await getSettings();
  if (actor === 'admin') throw forbidden();
  if (o.status !== 'completed' || !o.completed_at) throw bad('Baho faqat yakunlangan buyurtma bo\'yicha qoldiriladi');
  if (Date.now() - new Date(o.completed_at) > s.reviewD * 864e5) throw bad(`Baho qoldirish muddati (${s.reviewD} kun) tugagan`);
  const d = z.object({ stars: z.coerce.number().int().min(1).max(5), scores: z.record(z.number().int().min(1).max(5)).default({}), body: z.string().max(2000).optional() }).parse(req.body);
  const target = actor === 'renter' ? o.owner_id : o.renter_id;
  const rv = await tx(async db => {
    const x = (await db.query('INSERT INTO reviews(order_id,author_id,target_user_id,equipment_id,stars,scores,body) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *', [o.id, req.user.id, target, actor === 'renter' ? o.equipment_id : null, d.stars, JSON.stringify(d.scores), d.body || null])).rows[0];
    await db.query('UPDATE users SET rating=(SELECT round(avg(stars)::numeric,2) FROM reviews WHERE target_user_id=$1 AND NOT hidden), rating_count=(SELECT count(*) FROM reviews WHERE target_user_id=$1 AND NOT hidden) WHERE id=$1', [target]);
    await db.query("UPDATE users SET status='watch' WHERE id=$1 AND rating < 4 AND rating_count >= 3 AND status='active'", [target]); // past reyting — admin nazoratiga
    if (actor === 'renter') await db.query('UPDATE equipment SET rating=(SELECT round(avg(stars)::numeric,2) FROM reviews WHERE equipment_id=$1 AND NOT hidden), reviews_count=(SELECT count(*) FROM reviews WHERE equipment_id=$1 AND NOT hidden) WHERE id=$1', [o.equipment_id]);
    await notify(db, target, 'Yangi baho', `${d.stars} yulduz`, `order/${o.id}`);
    return x;
  });
  res.status(201).json({ review: rv });
}));
export default r;
