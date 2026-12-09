import { Router } from 'express';
import { q } from '../db.js';
import { wrap } from '../middleware/errors.js';
const r = Router();
// Toifalar daraxti va har biri uchun texnik maydonlar (uskuna qo'shish formasi shu bilan quriladi)
r.get('/', wrap(async (req, res) => {
  const cats = (await q('SELECT * FROM categories ORDER BY sort')).rows;
  const subs = (await q('SELECT * FROM subcategories ORDER BY id')).rows;
  const fields = (await q('SELECT * FROM spec_fields ORDER BY category_id, sort')).rows;
  res.json({ items: cats.map(c => ({ ...c, sub: subs.filter(s => s.category_id === c.id).map(s => ({ n: s.name, t: s.types })), fields: fields.filter(f => f.category_id === c.id).map(f => ({ id: f.id, label: f.label })) })) });
}));
export default r;
