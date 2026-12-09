import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { q, one, tx } from '../db.js';
import { wrap, bad, HttpError } from '../middleware/errors.js';
import { auth, signToken } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { getSettings } from '../services/settings.js';
import { audit, notify } from '../services/notify.js';

const r = Router();
export const normPhone = p => { const d = String(p || '').replace(/\D/g, ''); if (d.length === 9) return '+998' + d; if (d.length === 12 && d.startsWith('998')) return '+' + d; return null; };
export const publicUser = u => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, roles: u.roles, verified: u.verified, avatar: u.avatar_url, company: u.company_name || null, co: u.company_name || u.name, status: u.status });
const pwOk = (p, min) => typeof p === 'string' && p.length >= min && /[A-Za-z]/.test(p) && /\d/.test(p);

const regSchema = z.object({
  name: z.string().trim().min(3, "Ism-familiyani to'liq kiriting").max(120),
  email: z.string().trim().toLowerCase().email("Email noto'g'ri"),
  phone: z.string(), password: z.string(),
  role: z.enum(['renter', 'owner']),
  company: z.string().trim().max(160).optional().nullable()
});
/** Ro'yxatdan o'tish: rol + asosiy ma'lumotlar, darhol hisob yaratiladi (SMS tasdiqlashsiz) */
r.post('/register', rateLimit({ max: 10 }), wrap(async (req, res) => {
  const d = regSchema.parse(req.body); const s = await getSettings();
  const phone = normPhone(d.phone); if (!phone) throw bad("Telefon +998 XX XXX XX XX ko'rinishida bo'lsin");
  if (!pwOk(d.password, s.minPw)) throw bad(`Parol kamida ${s.minPw} belgi, harf va raqamdan iborat bo'lsin`);
  const out = await tx(async db => {
    if ((await db.query('SELECT 1 FROM users WHERE email=$1 OR phone=$2', [d.email, phone])).rowCount) throw bad('Bu email yoki telefon bilan hisob mavjud');
    let companyId = null, companyName = null;
    if (d.company && d.company.length >= 2) {
      const c = (await db.query('INSERT INTO companies(name) VALUES ($1) RETURNING id,name', [d.company])).rows[0];
      companyId = c.id; companyName = c.name;
    }
    const hash = await bcrypt.hash(d.password, 10);
    const u = (await db.query(`INSERT INTO users(name,email,phone,password_hash,roles,person_type,company_id,status) VALUES ($1,$2,$3,$4,$5,$6,$7,'active') RETURNING *`, [d.name, d.email, phone, hash, [d.role], companyId ? 'co' : 'pp', companyId])).rows[0];
    await audit(db, u.id, 'register', 'user', u.id, { role: d.role });
    return { ...u, company_name: companyName };
  });
  res.status(201).json({ token: signToken(out), user: publicUser(out) });
}));

r.post('/login', rateLimit({ max: 20 }), wrap(async (req, res) => {
  const { identifier, password } = z.object({ identifier: z.string().min(3), password: z.string().min(1) }).parse(req.body);
  const s = await getSettings();
  const key = identifier.includes('@') ? identifier.trim().toLowerCase() : normPhone(identifier);
  const u = key && await one('SELECT u.*, c.name AS company_name FROM users u LEFT JOIN companies c ON c.id=u.company_id WHERE u.email=$1 OR u.phone=$1', [key]);
  if (!u || u.status === 'deleted') throw new HttpError(401, "Login yoki parol noto'g'ri");
  if (u.locked_until && new Date(u.locked_until) > new Date()) {
    const min = Math.ceil((new Date(u.locked_until) - new Date()) / 60000);
    throw new HttpError(423, `Hisob vaqtincha bloklangan. ${min} daqiqadan keyin urinib ko'ring`, { lockedUntil: u.locked_until });
  }
  if (u.status === 'blocked') throw new HttpError(403, 'Hisobingiz bloklangan');
  if (!await bcrypt.compare(password, u.password_hash)) {
    const n = u.failed_logins + 1;
    if (n >= s.maxFails) { await q(`UPDATE users SET failed_logins=0, locked_until=now() + ($2 || ' minutes')::interval WHERE id=$1`, [u.id, String(s.lockM)]); throw new HttpError(423, `Hisob ${s.lockM} daqiqaga bloklandi`); }
    await q('UPDATE users SET failed_logins=$2 WHERE id=$1', [u.id, n]);
    throw new HttpError(401, `Login yoki parol noto'g'ri. Yana ${s.maxFails - n} ta urinish qoldi`);
  }
  await q('UPDATE users SET failed_logins=0, locked_until=NULL WHERE id=$1', [u.id]);
  res.json({ token: signToken(u), user: publicUser(u) });
}));

r.get('/me', auth, wrap(async (req, res) => {
  const u = await one('SELECT u.*, c.name AS company_name FROM users u LEFT JOIN companies c ON c.id=u.company_id WHERE u.id=$1', [req.user.id]);
  res.json({ user: publicUser(u), role: req.role });
}));
r.patch('/me', auth, wrap(async (req, res) => {
  const d = z.object({ name: z.string().trim().min(3).max(120).optional(), notifyPrefs: z.record(z.boolean()).optional(), twoFactor: z.boolean().optional() }).parse(req.body);
  const u = await one('UPDATE users SET name=COALESCE($2,name), notify_prefs=COALESCE($3,notify_prefs), two_factor=COALESCE($4,two_factor) WHERE id=$1 RETURNING *', [req.user.id, d.name ?? null, d.notifyPrefs ? JSON.stringify(d.notifyPrefs) : null, d.twoFactor ?? null]);
  res.json({ user: publicUser(u) });
}));
r.post('/me/password', auth, wrap(async (req, res) => {
  const { current, password } = z.object({ current: z.string(), password: z.string() }).parse(req.body); const s = await getSettings();
  const u = await one('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
  if (!await bcrypt.compare(current, u.password_hash)) throw bad("Joriy parol noto'g'ri");
  if (!pwOk(password, s.minPw)) throw bad(`Parol kamida ${s.minPw} belgi, harf va raqam`);
  await q('UPDATE users SET password_hash=$2 WHERE id=$1', [req.user.id, await bcrypt.hash(password, 10)]);
  res.json({ ok: true });
}));
r.post('/me/roles', auth, wrap(async (req, res) => {
  const { role } = z.object({ role: z.literal('owner') }).parse(req.body);
  const u = await one('UPDATE users SET roles = array_append(roles,$2) WHERE id=$1 AND NOT ($2 = ANY(roles)) RETURNING *', [req.user.id, role]);
  res.json({ ok: true, roles: u ? u.roles : req.user.roles, token: signToken(u || req.user, role) });
}));
/** Parolni tiklash so'rovi: adminlarga saytdagi bildirishnoma boradi, admin vaqtinchalik parol beradi */
r.post('/password/request', rateLimit({ max: 5 }), wrap(async (req, res) => {
  const { identifier } = z.object({ identifier: z.string().trim().min(3).max(120) }).parse(req.body);
  const key = identifier.includes('@') ? identifier.toLowerCase() : normPhone(identifier);
  const u = key && await one('SELECT id,name,phone,email FROM users WHERE (email=$1 OR phone=$1) AND status<>\'deleted\'', [key]);
  if (u) {
    const admins = (await q("SELECT id FROM users WHERE 'admin' = ANY(roles) AND status='active'")).rows.map(x => x.id);
    await notify(null, admins, 'Parolni tiklash so\'rovi', `${u.name} (${u.phone || u.email}) parolni tiklashni so'radi`, 'admin-users');
    await audit(null, u.id, 'password_request', 'user', u.id);
  }
  res.json({ ok: true }); // hisob borligini oshkor qilmaymiz
}));
export default r;
