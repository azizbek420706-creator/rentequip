import { q } from '../db.js';
/** Bildirishnoma faqat saytning o'zida ko'rsatiladi (qo'ng'iroqcha va «Bildirishnomalar» sahifasi) */
export async function notify(db, userIds, title, body = '', link = null) {
  const ids = [...new Set([].concat(userIds).filter(Boolean))];
  for (const id of ids) await (db || { query: q }).query('INSERT INTO notifications(user_id,title,body,link) VALUES ($1,$2,$3,$4)', [id, title, body, link]);
}
export async function audit(db, actorId, action, entity, entityId, data) {
  await (db || { query: q }).query('INSERT INTO audit_log(actor_id,action,entity,entity_id,data) VALUES ($1,$2,$3,$4,$5)', [actorId || null, action, entity || null, entityId == null ? null : String(entityId), data ? JSON.stringify(data) : null]);
}
