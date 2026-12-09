import { ZodError } from 'zod';
export class HttpError extends Error { constructor(status, message, data) { super(message); this.status = status; this.data = data; } }
export const bad = (m, d) => new HttpError(400, m, d);
export const forbidden = (m = "Ruxsat yo'q") => new HttpError(403, m);
export const notFound = (m = 'Topilmadi') => new HttpError(404, m);
export const conflict = (m, d) => new HttpError(409, m, d);
export const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) return res.status(400).json({ error: "Ma'lumotlar noto'g'ri", details: err.issues.map(i => ({ path: i.path.join('.'), message: i.message })) });
  if (err.code === '23P01') return res.status(409).json({ error: "Tanlangan sanalarda uskuna band" });
  if (err.code === '23505') return res.status(409).json({ error: 'Bunday yozuv allaqachon mavjud' });
  if (err.code === '23514' || err.code === '22007' || err.code === '22P02') return res.status(400).json({ error: err.message.includes("o'zgartirib") ? err.message : "Ma'lumot cheklovlarga mos emas" });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'So\'rov hajmi juda katta' });
  if (err.name === 'MulterError') return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Fayl hajmi juda katta' : 'Faylni yuklashda xato' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Serverda xato' : err.message, ...(err.data ? { data: err.data } : {}) });
}
