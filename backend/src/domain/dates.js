// Sana yordamchilari. Barcha sanalar 'YYYY-MM-DD' satr ko'rinishida, mahalliy (Toshkent) kun bo'yicha.
export const TZ = 'Asia/Tashkent';
export function todayISO(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function parseISO(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Noto'g'ri sana: ${s}`);
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) throw new Error(`Noto'g'ri sana: ${s}`);
  return dt;
}
export const toISO = (dt) => dt.toISOString().slice(0, 10);
export function addDays(s, n) { const d = parseISO(s); d.setUTCDate(d.getUTCDate() + n); return toISO(d); }
/** a dan b gacha (ikkalasi ham kiritilgan) kunlar soni */
export function daysInclusive(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 864e5) + 1; }
/** n ish kuni qo'shish (shanba va yakshanba hisoblanmaydi, bayramlar ro'yxati ixtiyoriy) */
export function addWorkDays(s, n, holidays = []) {
  let d = s, k = 0;
  while (k < n) { d = addDays(d, 1); const w = parseISO(d).getUTCDay(); if (w !== 0 && w !== 6 && !holidays.includes(d)) k++; }
  return d;
}
/** Ikki [a1,b1] va [a2,b2] yopiq sana oralig'i kesishadimi */
export const overlaps = (a1, b1, a2, b2) => a1 <= b2 && a2 <= b1;
/** Toshkent vaqti bo'yicha 'YYYY-MM-DD' + 'HH:MM' -> Date (UTC+5, yozgi vaqt yo'q) */
export function localDateTime(dateISO, time = '00:00') { return new Date(`${dateISO}T${time.length === 5 ? time : '00:00'}:00+05:00`); }
