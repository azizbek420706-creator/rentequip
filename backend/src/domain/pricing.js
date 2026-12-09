// Ijara narxi va garov kalkulyatori. Frontenddagi compute() bilan bir xil qoidalar.
// Barcha summalar so'mda butun son. Har bir qator alohida yaxlitlanadi, jami — qatorlar yig'indisi.
import { daysInclusive, addDays, localDateTime } from './dates.js';

export const DEFAULT_SETTINGS = Object.freeze({
  fee: 0, prepay: 30, insB: 3, insE: 6, depCut: 50, promo: 10, promoCode: '',
  replyH: 24, payReviewH: 24, holdM: 30, freeH: 48, refundD: 3, reviewD: 14, maxFails: 5, lockM: 15, minPw: 8,
  partnerPerKm: 45000, partnerMin: 1500000, maint: false
});
const R = Math.round;

/**
 * @param eq  uskuna: {price_day, price_hour, min_days, min_hours, operator_price, operator_required, operator_included,
 *                     delivery_per_km, delivery_min, self_pickup, deposit, promo_pct, category_id}
 * @param c   so'rov: {mode:'day'|'hour'|'month', start, end, months, startTime, endTime, operator, delivery:'self'|'owner'|'partner', km, insurance:'none'|'basic'|'ext', promo}
 * @param s   sozlamalar
 * @param today 'YYYY-MM-DD' — bo'sh kunlar aksiyasi uchun
 */
export function quote(eq, c, s = DEFAULT_SETTINGS, today) {
  const errors = [];
  const mode = c.mode || 'day';
  let start = c.start, end = c.end;
  if (mode === 'month') end = addDays(start, Math.max(1, +c.months || 1) * 30 - 1);
  if (end < start) errors.push("Tugash sanasi boshlanishdan oldin bo'lishi mumkin emas");
  if (today && start < today) errors.push("Boshlanish sanasi o'tib ketgan");

  let rent = 0, units = '', days = 1, hours = 0, discPct = 0;
  if (mode === 'hour') {
    if (!eq.price_hour || !eq.min_hours) errors.push('Bu uskuna soatbay berilmaydi');
    hours = Math.ceil((localDateTime(end, c.endTime || '18:00') - localDateTime(start, c.startTime || '08:00')) / 36e5);
    if (hours < 1) { errors.push("Soat oralig'i noto'g'ri"); hours = 1; }
    if (eq.min_hours && hours < eq.min_hours) errors.push(`Minimal ijara — ${eq.min_hours} soat`);
    rent = hours * (eq.price_hour || 0); units = `${hours} soat`; days = Math.max(1, Math.ceil(hours / 24));
  } else if (mode === 'month') {
    const m = Math.max(1, +c.months || 1); days = m * 30;
    rent = R(eq.price_day * 30 * 0.8) * m; units = `${m} oy`;
  } else {
    days = end >= start ? daysInclusive(start, end) : 1;
    if (days < eq.min_days) errors.push(`Minimal ijara — ${eq.min_days} kun`);
    rent = days * eq.price_day; units = `${days} kun`;
    discPct = days >= 30 ? 20 : days >= 7 ? 10 : 0;
  }
  const disc = R(rent * discPct / 100);
  let net = rent - disc;
  // bo'sh kunlar aksiyasi: egasi yoqqan bo'lsa va ijara 7 kun ichida boshlansa
  const promoDays = eq.promo_pct && mode !== 'month' && today && start >= today && daysInclusive(today, start) <= 8 ? R(net * eq.promo_pct / 100) : 0;
  net -= promoDays;

  const shifts = mode === 'hour' ? Math.ceil(hours / 8) : days;
  const operatorOn = !eq.operator_included && eq.operator_price > 0 && (c.operator || eq.operator_required);
  const operator = operatorOn ? shifts * eq.operator_price : 0;

  let delivery = 0, deliveryType = eq.operator_included ? 'included' : (c.delivery || 'self');
  if (deliveryType === 'self' && !eq.self_pickup && !eq.operator_included) errors.push("Bu uskunani o'zi olib ketish mumkin emas — yetkazishni tanlang");
  if (deliveryType === 'owner') {
    if (!eq.delivery_per_km && !eq.delivery_min) errors.push("Egasi yetkazib bermaydi");
    delivery = eq.delivery_per_km ? Math.max(eq.delivery_min, (+c.km || 0) * eq.delivery_per_km) : eq.delivery_min;
  } else if (deliveryType === 'partner') delivery = Math.max(s.partnerMin, (+c.km || 0) * s.partnerPerKm);

  const insurance = c.insurance === 'basic' ? R(net * s.insB / 100) : c.insurance === 'ext' ? R(net * s.insE / 100) : 0;
  const code = String(c.promo || '').trim().toUpperCase();
  const promoOk = !!code && code === s.promoCode;
  if (code && !promoOk) errors.push('Promokod topilmadi yoki muddati tugagan');
  const promo = promoOk ? R(net * s.promo / 100) : 0;
  const subtotal = net + operator + delivery + insurance - promo;
  const fee = R(subtotal * s.fee / 100);
  const total = subtotal + fee;
  const deposit = c.insurance && c.insurance !== 'none' ? R(eq.deposit * (1 - s.depCut / 100)) : eq.deposit;
  const prepay = R(total * s.prepay / 100);
  return { mode, start, end, days, hours, units, rent, discPct, disc, promoDays, operator, delivery, deliveryType, insurance,
    promo, promoOk, subtotal, fee, total, deposit, prepay, firstPayment: prepay + deposit, errors };
}
