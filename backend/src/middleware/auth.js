import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { one } from '../db.js';
import { HttpError, forbidden } from './errors.js';
export const signToken = (u, activeRole) => jwt.sign({ sub: u.id, roles: u.roles, role: activeRole || u.roles[0] }, config.jwtSecret, { expiresIn: config.jwtTtl });
/** Bearer tokenni tekshiradi; foydalanuvchi bloklangan bo'lsa rad etadi. X-Role sarlavhasi bilan faol rol tanlanadi. */
export async function auth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) throw new HttpError(401, 'Avval tizimga kiring');
    let p; try { p = jwt.verify(h.slice(7), config.jwtSecret); } catch { throw new HttpError(401, 'Sessiya muddati tugagan — qayta kiring'); }
    const u = await one('SELECT id,name,email,phone,roles,status,company_id,verified,avatar_url FROM users WHERE id=$1', [p.sub]);
    if (!u || u.status === 'deleted') throw new HttpError(401, 'Hisob topilmadi');
    if (u.status === 'blocked') throw forbidden('Hisobingiz bloklangan — qo\'llab-quvvatlashga murojaat qiling');
    const want = req.headers['x-role'] || p.role;
    req.user = u; req.role = u.roles.includes(want) ? want : u.roles[0];
    next();
  } catch (e) { next(e); }
}
export const role = (...allowed) => (req, res, next) => (allowed.includes(req.role) ? next() : next(forbidden(`Bu amal faqat: ${allowed.join(', ')}`)));
