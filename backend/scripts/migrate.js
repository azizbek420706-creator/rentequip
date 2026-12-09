// SQL migratsiyalarni ketma-ket qo'llaydi (sql/*.sql, nomi bo'yicha tartibda). Har biri bir marta.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';
const dir = fileURLToPath(new URL('../sql/', import.meta.url));
await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
const done = new Set((await pool.query('SELECT name FROM schema_migrations')).rows.map(r => r.name));
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  if (done.has(f)) continue;
  const c = await pool.connect();
  try { await c.query('BEGIN'); await c.query(fs.readFileSync(path.join(dir, f), 'utf8')); await c.query('INSERT INTO schema_migrations(name) VALUES ($1)', [f]); await c.query('COMMIT'); console.log('✓', f); }
  catch (e) { await c.query('ROLLBACK'); console.error('✗', f, e.message); process.exit(1); }
  finally { c.release(); }
}
await pool.end();
