// Fon vazifalari: har JOBS_INTERVAL_MS da ishlaydi (bir nechta server bo'lsa — FOR UPDATE SKIP LOCKED bilan xavfsiz)
import { tx, q } from './db.js';
import { notify } from './services/notify.js';

/** Egasi replyH soat ichida javob bermagan buyurtmalarni avtomatik bekor qiladi va sanalarni bo'shatadi */
export async function expirePendingOrders() {
  return tx(async db => {
    const rows = (await db.query(`SELECT id, renter_id, owner_id FROM orders WHERE status='pending' AND reply_deadline < now() FOR UPDATE SKIP LOCKED`)).rows;
    for (const o of rows) {
      await db.query("UPDATE orders SET status='cancelled', updated_at=now() WHERE id=$1", [o.id]);
      await db.query('DELETE FROM blocks WHERE order_id=$1', [o.id]);
      await db.query("INSERT INTO order_history(order_id,status,note) VALUES ($1,'cancelled','Egasi belgilangan muddatda javob bermadi — avtomatik bekor qilindi')", [o.id]);
      await notify(db, [o.renter_id, o.owner_id], `#${o.id} avtomatik bekor qilindi`, 'Egasi belgilangan muddatda javob bermadi', `order/${o.id}`);
    }
    return rows.length;
  });
}
/** Ega to'lovga payReviewH soat javob bermasa — administratorga avtomatik uzatiladi (ijarachi kutib qolmasin) */
export async function escalateStalePayments() {
  const hrs = (await q("SELECT value FROM settings WHERE key='payReviewH'")).rows[0]?.value ?? 24;
  return tx(async db => {
    const rows = (await db.query(`SELECT o.id, o.renter_id, o.owner_id, p.id AS pid, p.created_at FROM orders o JOIN payments p ON p.order_id=o.id AND p.status='review'
      WHERE o.pay_dispute IS NULL AND o.status IN ('payment_review','active') AND p.created_at < now() - ($1 || ' hours')::interval FOR UPDATE OF o SKIP LOCKED`, [String(hrs)])).rows;
    const admins = (await db.query("SELECT id FROM users WHERE 'admin' = ANY(roles) AND status<>'deleted'")).rows.map(x => x.id);
    for (const o of rows) {
      await db.query('UPDATE orders SET pay_dispute=$2 WHERE id=$1', [o.id, JSON.stringify({ at: new Date().toISOString(), by: 'system', note: `Ega ${hrs} soat ichida to'lovga javob bermadi`, paymentId: o.pid })]);
      await db.query("INSERT INTO order_history(order_id,status,note) SELECT id,status,$2 FROM orders WHERE id=$1", [o.id, "Ega to'lovga javob bermadi — administratorga uzatildi"]);
      await notify(db, [...admins, o.renter_id, o.owner_id], `#${o.id}: to'lov administratorga uzatildi`, `Ega ${hrs} soat ichida javob bermadi`, `order/${o.id}`);
    }
    return rows.length;
  });
}
/** Muddati o'tgan 30 daqiqalik bronlarni o'chiradi */
export async function purgeHolds() { return (await q("DELETE FROM blocks WHERE kind='hold' AND expires_at <= now()")).rowCount; }
export async function runJobs() {
  const [a, b, c] = [await expirePendingOrders(), await purgeHolds(), await escalateStalePayments()];
  return { expired: a, holds: b, escalated: c };
}
export function startJobs(ms) {
  const t = setInterval(() => runJobs().catch(e => console.error('[jobs]', e.message)), ms);
  t.unref(); return t;
}
