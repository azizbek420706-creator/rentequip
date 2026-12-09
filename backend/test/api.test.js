// Integratsion testlar: haqiqiy PostgreSQL bilan to'liq ijara jarayoni.
// Ishga tushirish: TEST_DATABASE_URL=postgres://... npm test  (baza har safar qaytadan yaratiladi)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import pg from 'pg';

const URL_ = process.env.TEST_DATABASE_URL;
const skip = !URL_ && 'TEST_DATABASE_URL berilmagan — integratsion testlar o\'tkazib yuborildi';
let request, app, pool, runJobs, addDays, todayISO;
const tok = {};

before(async () => {
  if (skip) return;
  const u = new URL(URL_); const dbName = u.pathname.slice(1); const adminUrl = URL_.replace(`/${dbName}`, '/postgres');
  const admin = new pg.Client({ connectionString: adminUrl }); await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`); await admin.query(`CREATE DATABASE ${dbName}`); await admin.end();
  const env = { ...process.env, DATABASE_URL: URL_ };
  execFileSync('node', ['scripts/migrate.js'], { env }); execFileSync('node', ['scripts/seed.js'], { env });
  process.env.DATABASE_URL = URL_; process.env.NODE_ENV = 'test';
  request = (await import('supertest')).default;
  app = (await import('../src/app.js')).createApp();
  pool = (await import('../src/db.js')).pool;
  runJobs = (await import('../src/jobs.js')).runJobs;
  ({ addDays, todayISO } = await import('../src/domain/dates.js'));
  for (const [k, email] of [['renter', 'ijarachi@demo.uz'], ['owner', 'egasi@demo.uz'], ['admin', 'admin@demo.uz']]) {
    const r = await request(app).post('/api/auth/login').send({ identifier: email, password: 'Demo1234' }); assert.equal(r.status, 200, r.text); tok[k] = r.body.token;
  }
});
after(async () => { if (pool) await pool.end(); });
const H = (who, role) => ({ Authorization: 'Bearer ' + tok[who], ...(role ? { 'X-Role': role } : {}) });
const D = n => addDays(todayISO(), n);
const act = { motoHours: '5400', fuel: "To'liq", photos: ['https://example.com/1.jpg'], signedOwner: true, signedRenter: true };
let eqId;

test('health va katalog (frontend formati)', { skip }, async () => {
  assert.equal((await request(app).get('/api/health')).body.ok, true);
  const r = await request(app).get('/api/equipment?format=frontend&limit=50'); assert.equal(r.status, 200); assert.equal(r.body.items.length, 14);
  assert.ok(r.body.items[0].pd > 0 && r.body.items[0].owner.n);
  const t = await request(app).get('/api/equipment?city=Toshkent&category=exc'); assert.ok(t.body.items.every(x => x.city === 'Toshkent' && x.category_id === 'exc'));
});

test("kirish: 5 marta noto'g'ri parol — 15 daqiqaga blok", { skip }, async () => {
  for (let i = 0; i < 4; i++) assert.equal((await request(app).post('/api/auth/login').send({ identifier: '+998 90 666 77 88', password: 'xato1234' })).status, 401);
  const r = await request(app).post('/api/auth/login').send({ identifier: '+998906667788', password: 'xato1234' }); assert.equal(r.status, 423);
  assert.equal((await request(app).post('/api/auth/login').send({ identifier: 'mega@demo.uz', password: 'Demo1234' })).status, 423); // to'g'ri parol ham bloklangan paytda rad etiladi
});

test("ro'yxatdan o'tish: darhol hisob, takroriy telefon, zaif parol; parol tiklash so'rovi", { skip }, async () => {
  const base = { name: 'Test Pudratchi', email: 'TEST@Example.uz', phone: '971234567', password: 'Parol1234', role: 'renter', company: 'Test Qurilish MChJ' };
  const ok = await request(app).post('/api/auth/register').send(base); assert.equal(ok.status, 201, ok.text);
  assert.equal(ok.body.user.email, 'test@example.uz'); assert.equal(ok.body.user.phone, '+998971234567'); assert.equal(ok.body.user.company, 'Test Qurilish MChJ');
  assert.equal((await request(app).post('/api/auth/register').send({ ...base, email: 'boshqa@example.uz' })).status, 400);
  assert.equal((await request(app).post('/api/auth/register').send({ ...base, email: 'x@example.uz', phone: '971112233', password: 'qisqa' })).status, 400);
  const solo = await request(app).post('/api/auth/register').send({ ...base, email: 'solo@example.uz', phone: '971112244', company: '' }); assert.equal(solo.status, 201); assert.equal(solo.body.user.company, null);
  assert.equal((await request(app).post('/api/auth/password/request').send({ identifier: '971234567' })).status, 200);
  const tp = await request(app).post(`/api/admin/users/${ok.body.user.id}/temp-password`).set(H('admin')); assert.equal(tp.status, 200, tp.text);
  assert.equal((await request(app).post('/api/auth/login').send({ identifier: 'test@example.uz', password: tp.body.password })).status, 200);
});

test("egasi e'lon qo'shadi, admin tasdiqlaydi; rad etishda sabab majburiy", { skip }, async () => {
  const body = { name: 'Ekskavator Hyundai R220', category_id: 'exc', sub: 'Ekskavator', type: 'Gusenitsali', brand: 'Hyundai', model: 'R220LC-9S', year: 2020, city: 'Toshkent', price_day: 2000000, price_hour: 280000, deposit: 10000000, self_pickup: true, photos: ['a.jpg', 'b.jpg', 'c.jpg'] };
  assert.equal((await request(app).post('/api/equipment').set(H('owner')).send({ ...body, photos: ['a.jpg'] })).status, 400);
  assert.equal((await request(app).post('/api/equipment').set(H('renter', 'renter')).send(body)).status, 403);
  const c = await request(app).post('/api/equipment').set(H('owner')).send(body); assert.equal(c.status, 201); assert.equal(c.body.item.status, 'review'); eqId = c.body.item.id;
  assert.equal((await request(app).post(`/api/equipment/${eqId}/moderate`).set(H('admin')).send({ decision: 'reject' })).status, 400);
  const m = await request(app).post(`/api/equipment/${eqId}/moderate`).set(H('admin')).send({ decision: 'approve' }); assert.equal(m.body.item.status, 'active');
});

test('bir vaqtda ikki bron — faqat bittasi o\'tadi (bazadagi EXCLUDE)', { skip }, async () => {
  const o = { equipmentId: eqId, start: D(3), end: D(5), delivery: 'self', address: 'Toshkent, Chilonzor', project: 'Test', agree: true };
  const [a, b] = await Promise.all([request(app).post('/api/orders').set(H('renter', 'renter')).send(o), request(app).post('/api/orders').set(H('renter', 'renter')).send(o)]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  const busy = await request(app).get(`/api/equipment?from=${D(4)}&to=${D(4)}&q=Hyundai`); assert.equal(busy.body.total, 0); // band uskuna sanalar bo'yicha qidiruvda chiqmaydi
});

test("to'liq ijara jarayoni: tasdiq → to'lov → yetkazish → topshirish → uzaytirish → qaytarish → da'vo → nizo → admin qarori → baho", { skip }, async () => {
  const list = await request(app).get('/api/orders').set(H('renter', 'renter')); const id = list.body.items.find(x => x.equipment_id === eqId).id;
  assert.equal((await request(app).post(`/api/orders/${id}/accept`).set(H('renter', 'renter'))).status, 403); // ijarachi tasdiqlay olmaydi
  const acc = await request(app).post(`/api/orders/${id}/accept`).set(H('owner')); assert.equal(acc.status, 200, acc.text); assert.equal(acc.body.order.status, 'awaiting_payment');
  // to'lov: ijarachi turini tanlab qayd etadi → ijaraga beruvchi tasdiqlaydi yoki rad etadi
  assert.equal((await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'crypto' })).status, 400);
  const pay = await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'card', note: 'Humo 4417', proof: 'http://x/uploads/chek.jpg' }); assert.equal(pay.status, 200, pay.text); assert.equal(pay.body.order.status, 'payment_review'); assert.equal(pay.body.order.paid, 0);
  assert.equal((await request(app).post(`/api/orders/${id}/confirm-payment`).set(H('renter', 'renter'))).status, 403); // ijarachi o'zi tasdiqlay olmaydi
  const rej = await request(app).post(`/api/orders/${id}/reject-payment`).set(H('owner')).send({ reason: 'Kartaga tushmadi' }); assert.equal(rej.body.order.status, 'awaiting_payment');
  await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'cash' }).expect(200);
  const conf = await request(app).post(`/api/orders/${id}/confirm-payment`).set(H('owner')); assert.equal(conf.body.order.status, 'paid'); assert.equal(conf.body.order.paid, conf.body.order.total); assert.equal(conf.body.order.deposit_paid, true);
  await request(app).post(`/api/orders/${id}/ship`).set(H('owner')).expect(200);
  const h2 = await request(app).post(`/api/orders/${id}/handover`).set(H('renter', 'renter')).send(act); assert.equal(h2.body.order.status, 'active');
  // dalolatnomani o'zgartirib bo'lmaydi (trigger)
  await assert.rejects(pool.query("UPDATE acts SET moto_hours='1' WHERE order_id=$1", [id]));
  // uzaytirish: keyingi kun bo'sh — narx oshadi
  const before = h2.body.order.total; const ex = await request(app).post(`/api/orders/${id}/extend`).set(H('renter', 'renter')).send({ days: 1 });
  assert.equal(ex.status, 200, ex.text); assert.ok(ex.body.order.total > before); assert.equal(ex.body.order.end_date, D(6));
  // uzaytirish uchun qo'shimcha to'lov ham tasdiq orqali
  const ep = await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'card', proof: 'http://x/uploads/chek2.jpg' }); assert.equal(ep.body.order.status, 'active');
  const ec = await request(app).post(`/api/orders/${id}/confirm-payment`).set(H('owner')); assert.equal(ec.body.order.paid, ec.body.order.total);
  // boshqa ijarachi keyingi kunni band qiladi — endi uzaytirib bo'lmaydi
  const r2 = await request(app).post('/api/auth/register').send({ name: 'Ikkinchi Ijarachi', email: 'r2@demo.uz', phone: '935550011', password: 'Parol1234', role: 'renter' });
  const o2 = await request(app).post('/api/orders').set({ Authorization: 'Bearer ' + r2.body.token }).send({ equipmentId: eqId, start: D(7), end: D(8), delivery: 'self', address: 'Toshkent', agree: true, project: 'Loyiha B' });
  assert.equal(o2.status, 201, o2.text);
  assert.equal((await request(app).post(`/api/orders/${id}/extend`).set(H('renter', 'renter')).send({ days: 1 })).status, 409);
  // qaytarish va da'vo
  await request(app).post(`/api/orders/${id}/start-return`).set(H('renter', 'renter')).expect(200);
  assert.equal((await request(app).post(`/api/orders/${id}/claim`).set(H('owner')).send({ amount: 1000000, reason: 'Kovsh tishi singan' })).status, 400); // avval qaytarish dalolatnomasi
  await request(app).post(`/api/orders/${id}/return-act`).set(H('owner')).send({ ...act, defects: 'Kovsh tishi singan' }).expect(200);
  const cl = await request(app).post(`/api/orders/${id}/claim`).set(H('owner')).send({ amount: 999999999, reason: 'Kovsh tishi singan, 3-foto' });
  assert.equal(cl.body.order.claim_amount, cl.body.order.deposit); // garovdan oshmaydi
  await request(app).post(`/api/orders/${id}/dispute`).set(H('renter', 'renter')).send({ reason: 'Nuqson avvaldan bor edi' }).expect(200);
  assert.equal((await request(app).post(`/api/orders/${id}/resolve`).set(H('owner')).send({ withhold: 1 })).status, 403);
  const res = await request(app).post(`/api/orders/${id}/resolve`).set(H('admin')).send({ withhold: 2000000 }); assert.equal(res.body.order.status, 'completed');
  const det = await request(app).get(`/api/orders/${id}`).set(H('renter', 'renter'));
  const refund = det.body.payments.find(p => p.kind === 'deposit_refund'); assert.equal(refund.amount, det.body.order.deposit - 2000000); assert.equal(refund.status, 'scheduled');
  assert.equal(det.body.payments.filter(p => p.kind === 'payment' && p.status === 'rejected').length, 1); // rad etilgan to'lov tarixda qoladi
  // baho: bir marta
  assert.equal((await request(app).post(`/api/orders/${id}/review`).set(H('renter', 'renter')).send({ stars: 4, scores: { holat: 4 } })).status, 201);
  assert.equal((await request(app).post(`/api/orders/${id}/review`).set(H('renter', 'renter')).send({ stars: 5 })).status, 409);
  // faol buyurtma bor — uskunani o'chirib bo'lmaydi
  assert.equal((await request(app).delete(`/api/equipment/${eqId}`).set(H('owner'))).status, 409);
});

test("bekor qilish: 48 soatdan kam qolsa bir kunlik narx ushlanadi", { skip }, async () => {
  const o = await request(app).post('/api/orders').set(H('renter', 'renter')).send({ equipmentId: eqId, start: D(1), end: D(2), delivery: 'self', address: 'Toshkent', agree: true, project: 'Loyiha C' });
  assert.equal(o.status, 201, o.text + ' ' + JSON.stringify(o.body)); const id = o.body.order.id;
  await request(app).post(`/api/orders/${id}/accept`).set(H('owner')).expect(200);
  await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'bank', proof: 'http://x/uploads/chek3.jpg' }).expect(200);
  await request(app).post(`/api/orders/${id}/confirm-payment`).set(H('owner')).expect(200);
  const c = await request(app).post(`/api/orders/${id}/cancel`).set(H('renter', 'renter')); assert.equal(c.status, 200);
  assert.equal(c.body.refund.keep, 2000000); assert.equal(c.body.refund.refund, c.body.order.paid - 2000000);
  const free = await request(app).get(`/api/equipment?from=${D(1)}&to=${D(2)}&q=Hyundai`); assert.equal(free.body.total, 1); // sanalar bo'shadi
});

test('egasi javob bermasa — avtomatik bekor qilish (fon vazifasi)', { skip }, async () => {
  const o = await request(app).post('/api/orders').set(H('renter', 'renter')).send({ equipmentId: eqId, start: D(20), end: D(21), delivery: 'self', address: 'Toshkent', agree: true, project: 'Loyiha D' });
  await pool.query("UPDATE orders SET reply_deadline=now() - interval '1 minute' WHERE id=$1", [o.body.order.id]);
  const j = await runJobs(); assert.ok(j.expired >= 1);
  const d = await request(app).get(`/api/orders/${o.body.order.id}`).set(H('renter', 'renter')); assert.equal(d.body.order.status, 'cancelled');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM blocks WHERE order_id=$1', [o.body.order.id])).rows[0].n, 0);
});

test("admin sozlamalari algoritmlarga ta'sir qiladi va cheklangan", { skip }, async () => {
  assert.equal((await request(app).put('/api/admin/settings').set(H('admin')).send({ replyH: 999 })).status, 400);
  assert.equal((await request(app).put('/api/admin/settings').set(H('owner')).send({ replyH: 12 })).status, 403);
  await request(app).put('/api/admin/settings').set(H('admin')).send({ replyH: 12, fee: 7 }).expect(200);
  const qt = await request(app).post(`/api/equipment/${eqId}/quote`).send({ start: D(30), end: D(30), delivery: 'self' }); assert.equal(qt.body.fee, Math.round(qt.body.subtotal * 0.07));
  const o = await request(app).post('/api/orders').set(H('renter', 'renter')).send({ equipmentId: eqId, start: D(30), end: D(30), delivery: 'self', address: 'Toshkent', agree: true, project: 'Loyiha E' });
  const h = (new Date(o.body.order.reply_deadline) - new Date(o.body.order.created_at)) / 36e5; assert.ok(Math.abs(h - 12) < 0.01);
});

test('kontaktlar tasdiqdan oldin yashirin; begona foydalanuvchi buyurtmani ko\'ra olmaydi', { skip }, async () => {
  const o = await request(app).post('/api/orders').set(H('renter', 'renter')).send({ equipmentId: eqId, start: D(40), end: D(40), delivery: 'self', address: 'Toshkent', agree: true, project: 'Loyiha F' });
  const asOwner = await request(app).get(`/api/orders/${o.body.order.id}`).set(H('owner'));
  assert.ok(asOwner.body.people.every(p => p.phone === null)); assert.equal(asOwner.body.order.address, null);
  const otp = await request(app).post('/api/auth/otp').send({ phone: '935550022', purpose: 'register' });
  const x = await request(app).post('/api/auth/register').send({ name: 'Begona Odam', email: 'x@demo.uz', phone: '935550022', password: 'Parol1234', role: 'renter', type: 'pp', passport: 'AD1234567', pinfl: '12345678901288', otp: otp.body.devCode });
  assert.equal((await request(app).get(`/api/orders/${o.body.order.id}`).set({ Authorization: 'Bearer ' + x.body.token })).status, 403);
});

test("to'lov nizosi: chek majburiy, ega rad etsa ijarachi nizo ochadi, administrator hal qiladi", { skip }, async () => {
  const o = await request(app).post('/api/orders').set(H('renter', 'renter')).send({ equipmentId: eqId, start: D(60), end: D(61), delivery: 'self', address: 'Toshkent', agree: true, project: 'Nizo sinovi' });
  assert.equal(o.status, 201, o.text); const id = o.body.order.id;
  // shartlarga rozilik majburiy
  assert.equal((await request(app).post('/api/orders').set(H('renter', 'renter')).send({ equipmentId: eqId, start: D(70), end: D(71), delivery: 'self', address: 'Toshkent', project: 'Rozilik yo\'q' })).status, 400);
  await request(app).post(`/api/orders/${id}/accept`).set(H('owner')).expect(200);
  const c = await request(app).get(`/api/orders/${id}`).set(H('renter', 'renter')); assert.ok(c.body.contract.signed_renter_at && c.body.contract.signed_owner_at); // ikki tomon rozi — shartnoma kuchda
  // karta uchun chek kerak
  assert.equal((await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'card' })).status, 400);
  await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'card', proof: 'http://x/uploads/chek9.jpg', note: 'Humo 1234' }).expect(200);
  // ega 24 soat kutilmagan — ijarachi hali administratorga yozolmaydi
  assert.equal((await request(app).post(`/api/orders/${id}/escalate-payment`).set(H('renter', 'renter'))).status, 400);
  // ega rad etadi, ijarachi nizo ochadi
  assert.equal((await request(app).post(`/api/orders/${id}/dispute-payment`).set(H('renter', 'renter')).send({ note: 'Pul o\'tdi' })).status, 400); // hali rad etilmagan
  await request(app).post(`/api/orders/${id}/reject-payment`).set(H('owner')).send({ reason: 'Pul tushmadi' }).expect(200);
  assert.equal((await request(app).post(`/api/orders/${id}/dispute-payment`).set(H('owner')).send({ note: 'xxxxxxxx' })).status, 403);
  const d = await request(app).post(`/api/orders/${id}/dispute-payment`).set(H('renter', 'renter')).send({ note: "Pul o'tkazildi, chek biriktirilgan" }); assert.equal(d.status, 200, d.text); assert.ok(d.body.order.pay_dispute);
  assert.equal((await request(app).post(`/api/orders/${id}/dispute-payment`).set(H('renter', 'renter')).send({ note: "Yana bir bor yozaman" })).status, 400); // bir marta
  // administrator ro'yxatda ko'radi (chek bilan)
  const l = await request(app).get('/api/admin/pay-disputes').set(H('admin')); const it = l.body.items.find(x => x.id === id); assert.ok(it && it.payments.some(p => p.proof && p.status === 'disputed'));
  assert.equal((await request(app).post(`/api/orders/${id}/resolve-payment`).set(H('owner')).send({ decision: 'confirm', note: 'xxxx' })).status, 403);
  assert.equal((await request(app).post(`/api/orders/${id}/resolve-payment`).set(H('admin')).send({ decision: 'confirm' })).status, 400); // sabab majburiy
  const r = await request(app).post(`/api/orders/${id}/resolve-payment`).set(H('admin')).send({ decision: 'confirm', note: "Chek bank ilovasida tekshirildi" });
  assert.equal(r.status, 200, r.text); assert.equal(r.body.order.status, 'paid'); assert.equal(r.body.order.pay_dispute, null); assert.equal(r.body.order.paid, r.body.order.total);
  await request(app).post(`/api/orders/${id}/cancel`).set(H('renter', 'renter')).expect(200);
});

test("jobs: ega javob bermagan to'lov administratorga uzatiladi", { skip }, async () => {
  const { runJobs } = await import('../src/jobs.js'); const { pool } = await import('../src/db.js');
  const o = await request(app).post('/api/orders').set(H('renter', 'renter')).send({ equipmentId: eqId, start: D(80), end: D(80), delivery: 'self', address: 'Toshkent', agree: true, project: 'Avto-uzatish' });
  const id = o.body.order.id; await request(app).post(`/api/orders/${id}/accept`).set(H('owner')).expect(200);
  await request(app).post(`/api/orders/${id}/pay`).set(H('renter', 'renter')).send({ method: 'cash' }).expect(200);
  await pool.query("UPDATE payments SET created_at = now() - interval '30 hours' WHERE order_id=$1", [id]);
  const j = await runJobs(); assert.ok(j.escalated >= 1);
  const det = await request(app).get(`/api/orders/${id}`).set(H('owner')); assert.equal(det.body.order.pay_dispute.by, 'system');
  await request(app).post(`/api/orders/${id}/confirm-payment`).set(H('owner')).expect(200); // ega tasdiqlasa nizo o'z-o'zidan yopiladi
  assert.equal((await request(app).get(`/api/orders/${id}`).set(H('owner'))).body.order.pay_dispute, null);
  await request(app).post(`/api/orders/${id}/cancel`).set(H('renter', 'renter')).expect(200);
});
