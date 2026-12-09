// Oddiy xotiradagi so'rov chegarasi (bitta server uchun). Bir nechta serverda Redis ishlating.
const hits = new Map();
export const rateLimit = ({ windowMs = 60000, max = 30, key = req => req.ip } = {}) => (req, res, next) => {
  const k = key(req) + ':' + req.baseUrl + req.path, now = Date.now();
  const h = hits.get(k) || { n: 0, reset: now + windowMs };
  if (now > h.reset) { h.n = 0; h.reset = now + windowMs; }
  h.n++; hits.set(k, h);
  if (h.n > max) return res.status(429).json({ error: "Juda ko'p so'rov — birozdan keyin urinib ko'ring" });
  next();
};
