// Namuna ma'lumotlar: toifalar, demo foydalanuvchilar (parol: Demo1234), uskunalar.
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';
const data = JSON.parse(fs.readFileSync(new URL('./seed-data.json', import.meta.url)));
const c = await pool.connect();
try {
  await c.query('BEGIN');
  for (const [i, cat] of data.cats.entries()) {
    await c.query('INSERT INTO categories(id,name,sort) VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name', [cat.id, cat.name, i]);
    for (const s of cat.sub) await c.query('INSERT INTO subcategories(category_id,name,types) VALUES ($1,$2,$3) ON CONFLICT (category_id,name) DO NOTHING', [cat.id, s.n, s.t]);
    if (!(await c.query('SELECT 1 FROM spec_fields WHERE category_id=$1', [cat.id])).rowCount)
      for (const [k, f] of (data.schema[cat.id] || []).entries()) await c.query('INSERT INTO spec_fields(category_id,label,sort) VALUES ($1,$2,$3)', [cat.id, f, k]);
  }
  const hash = await bcrypt.hash('Demo1234', 10);
  const company = async (name, inn, limit) => (await c.query('INSERT INTO companies(name,inn,address,credit_limit) VALUES ($1,$2,$3,$4) ON CONFLICT (inn) DO UPDATE SET name=EXCLUDED.name RETURNING id', [name, inn, 'Toshkent', limit])).rows[0].id;
  const user = async (name, email, phone, roles, companyId) => (await c.query(`INSERT INTO users(name,email,phone,password_hash,roles,company_id,verified,status) VALUES ($1,$2,$3,$4,$5,$6,true,'active')
    ON CONFLICT (email) DO UPDATE SET roles=EXCLUDED.roles RETURNING id`, [name, email, phone, hash, roles, companyId])).rows[0].id;
  const baraka = await company('Baraka Qurilish MChJ', '302418775', 50000000);
  const sergeli = await company('Sergeli Texnopark MChJ', '301112233', 0);
  const lizing = await company('Baraka Lizing MChJ', '303334455', 0);
  const owners = [
    await user('Sardor Tursunov', 'egasi@demo.uz', '+998902223344', ['owner'], sergeli),
    await user('Baraka Lizing', 'lizing@demo.uz', '+998904445566', ['owner'], lizing),
    await user('Javlon Rahimov', 'javlon@demo.uz', '+998905556677', ['owner'], null),
    await user('Mega Stroy Servis', 'mega@demo.uz', '+998906667788', ['owner'], null)];
  await user('Aziz Karimov', 'ijarachi@demo.uz', '+998901112233', ['renter', 'owner'], baraka);
  await user('Dilnoza Rahimova', 'admin@demo.uz', '+998903334455', ['admin'], null);
  if (!(await c.query('SELECT 1 FROM equipment LIMIT 1')).rowCount) {
    for (const it of data.items) {
      const { owner, ...e } = it; e.owner_id = owners[owner]; e.status = 'active'; e.specs = JSON.stringify(e.specs);
      const ks = Object.keys(e);
      await c.query(`INSERT INTO equipment(${ks}) VALUES (${ks.map((_, i) => '$' + (i + 1))})`, ks.map(k => e[k]));
    }
  }
  await c.query('COMMIT'); console.log('✓ Namuna ma\'lumotlar yuklandi. Demo hisoblar: ijarachi@demo.uz, egasi@demo.uz, admin@demo.uz — parol Demo1234');
} catch (e) { await c.query('ROLLBACK'); console.error(e); process.exit(1); } finally { c.release(); await pool.end(); }
