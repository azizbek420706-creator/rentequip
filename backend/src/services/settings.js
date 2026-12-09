import { q } from '../db.js';
import { DEFAULT_SETTINGS } from '../domain/pricing.js';
let cache = null, at = 0;
export async function getSettings() {
  if (cache && Date.now() - at < 5000) return cache;
  const r = await q('SELECT key, value FROM settings');
  cache = { ...DEFAULT_SETTINGS }; for (const row of r.rows) cache[row.key] = row.value; at = Date.now();
  return cache;
}
export const invalidateSettings = () => { cache = null; };
// Admin o'zgartira oladigan kalitlar va chegaralari
export const SETTING_RULES = {
  fee: [0, 30], prepay: [0, 100], insB: [0, 20], insE: [0, 30], depCut: [0, 100], promo: [0, 50],
  replyH: [1, 168], payReviewH: [1, 168], holdM: [5, 240], freeH: [0, 168], refundD: [1, 30], reviewD: [1, 90],
  maxFails: [3, 20], lockM: [1, 1440], minPw: [6, 32], partnerPerKm: [0, 1e6], partnerMin: [0, 1e8]
};
