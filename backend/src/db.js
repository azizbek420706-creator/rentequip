import pg from 'pg';
import { config } from './config.js';
pg.types.setTypeParser(20, v => (v === null ? null : Number(v)));      // bigint -> number (so'm summalari 2^53 dan kichik)
pg.types.setTypeParser(1700, v => (v === null ? null : Number(v)));    // numeric -> number
pg.types.setTypeParser(1082, v => v);                                  // date -> 'YYYY-MM-DD' satr
export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
export const q = (text, params) => pool.query(text, params);
export const one = async (text, params) => (await pool.query(text, params)).rows[0] || null;
/** Tranzaksiya: xato bo'lsa ROLLBACK */
export async function tx(fn) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
  finally { c.release(); }
}
