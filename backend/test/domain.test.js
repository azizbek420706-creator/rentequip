// Algoritmlar uchun unit testlar: narx, sanalar, holat mashinasi, qaytarish qoidalari
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quote, DEFAULT_SETTINGS } from '../src/domain/pricing.js';
// algoritm testlari xizmat haqi va promokod yoqilgan holatda ham tekshiriladi
const S = { ...DEFAULT_SETTINGS, fee: 5, promoCode: 'QURILISH10' };
import { addWorkDays, daysInclusive, overlaps, addDays } from '../src/domain/dates.js';
import { canTransition } from '../src/domain/orderMachine.js';
import { cancellationRefund, clampClaim } from '../src/domain/refunds.js';

const EQ = { price_day: 1000000, price_hour: 150000, min_days: 1, min_hours: 4, operator_price: 300000, operator_required: false, operator_included: false, delivery_per_km: 10000, delivery_min: 200000, self_pickup: true, deposit: 5000000, promo_pct: 0 };
const T = '2026-12-10';

test('kunbay: 3 kun, chegirmasiz, xizmat haqi 5%', () => {
  const r = quote(EQ, { mode: 'day', start: '2026-12-11', end: '2026-12-13', delivery: 'self' }, S, T);
  assert.equal(r.days, 3); assert.equal(r.rent, 3000000); assert.equal(r.disc, 0);
  assert.equal(r.fee, 150000); assert.equal(r.total, 3150000); assert.equal(r.deposit, 5000000);
  assert.equal(r.prepay, 945000); assert.equal(r.firstPayment, 5945000); assert.deepEqual(r.errors, []);
});
test('7 kundan −10%, 30 kundan −20%', () => {
  assert.equal(quote(EQ, { start: '2026-12-11', end: '2026-12-17', delivery: 'self' }, S, T).disc, 700000);
  assert.equal(quote(EQ, { start: '2026-12-11', end: '2027-01-09', delivery: 'self' }, S, T).discPct, 20);
  assert.equal(quote(EQ, { start: '2026-12-11', end: '2026-12-16', delivery: 'self' }, S, T).discPct, 0);
});
test('minimal muddat buzilsa xato', () => {
  const r = quote({ ...EQ, min_days: 7 }, { start: '2026-12-11', end: '2026-12-12', delivery: 'self' }, S, T);
  assert.ok(r.errors.some(e => e.includes('7 kun')));
});
test('soatbay: minimal soat va smena bo\'yicha operator', () => {
  const r = quote(EQ, { mode: 'hour', start: '2026-12-11', end: '2026-12-11', startTime: '08:00', endTime: '18:00', operator: true, delivery: 'self' }, S, T);
  assert.equal(r.hours, 10); assert.equal(r.rent, 1500000); assert.equal(r.operator, 600000); // 10 soat = 2 smena
  assert.ok(quote(EQ, { mode: 'hour', start: '2026-12-11', end: '2026-12-11', startTime: '08:00', endTime: '10:00', delivery: 'self' }, S, T).errors.some(e => e.includes('4 soat')));
});
test('oylik: 30 kun × 0.8 × oylar, tugash sanasi avtomatik', () => {
  const r = quote(EQ, { mode: 'month', start: '2026-12-11', months: 2, delivery: 'self' }, S, T);
  assert.equal(r.rent, 48000000); assert.equal(r.end, addDays('2026-12-11', 59));
});
test('yetkazish: km × tarif, minimal narxdan kam emas; tral hamkori', () => {
  assert.equal(quote(EQ, { start: '2026-12-11', end: '2026-12-11', delivery: 'owner', km: 5 }, S, T).delivery, 200000);
  assert.equal(quote(EQ, { start: '2026-12-11', end: '2026-12-11', delivery: 'owner', km: 50 }, S, T).delivery, 500000);
  assert.equal(quote(EQ, { start: '2026-12-11', end: '2026-12-11', delivery: 'partner', km: 10 }, S, T).delivery, 1500000);
  assert.ok(quote({ ...EQ, self_pickup: false }, { start: '2026-12-11', end: '2026-12-11', delivery: 'self' }, S, T).errors.length);
});
test("sug'urta garovni kamaytiradi, promokod va noto'g'ri promokod", () => {
  const r = quote(EQ, { start: '2026-12-11', end: '2026-12-11', delivery: 'self', insurance: 'basic', promo: 'qurilish10' }, S, T);
  assert.equal(r.insurance, 30000); assert.equal(r.deposit, 2500000); assert.equal(r.promo, 100000); assert.ok(r.promoOk);
  assert.ok(quote(EQ, { start: '2026-12-11', end: '2026-12-11', delivery: 'self', promo: 'XATO' }, S, T).errors.some(e => e.includes('Promokod')));
});
test("bo'sh kunlar aksiyasi faqat yaqin 7 kun ichida", () => {
  const e = { ...EQ, promo_pct: 15 };
  assert.equal(quote(e, { start: '2026-12-12', end: '2026-12-12', delivery: 'self' }, S, T).promoDays, 150000);
  assert.equal(quote(e, { start: '2026-12-25', end: '2026-12-25', delivery: 'self' }, S, T).promoDays, 0);
});
test('sanalar: o\'tib ketgan va teskari oraliq', () => {
  assert.ok(quote(EQ, { start: '2026-12-01', end: '2026-12-02', delivery: 'self' }, S, T).errors.length);
  assert.ok(quote(EQ, { start: '2026-12-12', end: '2026-12-11', delivery: 'self' }, S, T).errors.length);
});
test('ish kunlari: juma + 3 ish kuni = chorshanba', () => {
  assert.equal(addWorkDays('2026-12-11', 3), '2026-12-16'); // 11-dekabr juma
  assert.equal(addWorkDays('2026-12-11', 1, ['2026-12-14']), '2026-12-15');
  assert.equal(daysInclusive('2026-12-30', '2027-01-02'), 4);
  assert.ok(overlaps('2026-12-10', '2026-12-12', '2026-12-12', '2026-12-15'));
  assert.ok(!overlaps('2026-12-10', '2026-12-11', '2026-12-12', '2026-12-15'));
});
test('holat mashinasi: ruxsat etilgan va taqiqlangan o\'tishlar', () => {
  assert.deepEqual(canTransition('pending', 'accept', 'owner'), { ok: true, to: 'awaiting_payment' });
  assert.equal(canTransition('pending', 'accept', 'renter').ok, false);
  assert.equal(canTransition('pending', 'pay', 'renter').ok, false);
  assert.equal(canTransition('awaiting_payment', 'pay', 'renter').to, 'payment_review');
  assert.equal(canTransition('payment_review', 'confirm_payment', 'renter').ok, false);
  assert.equal(canTransition('payment_review', 'confirm_payment', 'owner').to, 'paid');
  assert.equal(canTransition('payment_review', 'reject_payment', 'owner').to, 'awaiting_payment');
  assert.equal(canTransition('completed', 'cancel', 'renter').ok, false);
  assert.equal(canTransition('delivering', 'handover', 'renter').to, 'active');
  assert.equal(canTransition('disputed', 'resolve', 'owner').ok, false);
  assert.equal(canTransition('pending', 'expire', 'system').to, 'cancelled');
});
test("bekor qilish: 48 soatdan oldin to'liq, kam qolsa bir kunlik narx ushlanadi", () => {
  const now = new Date('2026-12-10T10:00:00+05:00');
  assert.deepEqual({ ...cancellationRefund({ paid: 3000000, startDate: '2026-12-13', priceDay: 1000000 }, S, now), hoursLeft: 0 }, { hoursLeft: 0, keep: 0, refund: 3000000 });
  assert.equal(cancellationRefund({ paid: 3000000, startDate: '2026-12-11', priceDay: 1000000 }, S, now).keep, 1000000);
  assert.equal(cancellationRefund({ paid: 500000, startDate: '2026-12-11', priceDay: 1000000 }, S, now).keep, 500000); // to'langandan ko'p ushlanmaydi
  assert.equal(cancellationRefund({ paid: 0, startDate: '2026-12-11', priceDay: 1000000 }, S, now).keep, 0);
});
test("zarar da'vosi garovdan oshmaydi", () => { assert.equal(clampClaim(9e9, 5000000), 5000000); assert.equal(clampClaim(-5, 100), 0); });
