// Bekor qilish va garov qaytarish qoidalari
import { localDateTime, addWorkDays, todayISO } from './dates.js';

/** Ijaradan freeH soatdan ko'p qolgan bo'lsa — to'liq qaytariladi, aks holda bir kunlik narx ushlab qolinadi. */
export function cancellationRefund({ paid, startDate, startTime, priceDay }, settings, now = new Date()) {
  const hoursLeft = (localDateTime(startDate, startTime || '00:00') - now) / 36e5;
  const keep = paid > 0 && hoursLeft < settings.freeH ? Math.min(paid, priceDay) : 0;
  return { hoursLeft: Math.floor(hoursLeft), keep, refund: paid - keep };
}
/** Garov qaytariladigan sana: bugundan boshlab refundD ish kuni */
export const depositRefundDate = (settings, now = new Date(), holidays = []) => addWorkDays(todayISO(now), settings.refundD, holidays);
/** Zarar da'vosi garovdan oshmasligi kerak */
export function clampClaim(amount, deposit) { const a = Math.round(+amount || 0); if (a < 0) return 0; return Math.min(a, deposit); }
