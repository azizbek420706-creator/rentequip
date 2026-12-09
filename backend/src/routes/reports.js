import { Router } from 'express';
import { q, one } from '../db.js';
import { wrap } from '../middleware/errors.js';
import { auth } from '../middleware/auth.js';
import { getSettings } from '../services/settings.js';

// Hisobotlar davr bo'yicha: ?days=7|30|90|365
const r = Router();
r.use(auth);
const days = req => Math.min(3650, Math.max(1, +req.query.days || 30));
r.get('/owner', wrap(async (req, res) => {
  const d = days(req), s = await getSettings(), id = req.role === 'admin' && req.query.owner ? req.query.owner : req.user.id;
  const perItem = (await q(`SELECT e.id, e.name,
      COALESCE(sum(o.total - COALESCE((o.pricing->>'fee')::bigint,0)) FILTER (WHERE o.status IN ('active','returning','completed')),0)::bigint AS revenue,
      COALESCE(sum(o.end_date - o.start_date + 1) FILTER (WHERE o.status IN ('active','returning','completed')),0)::int AS rent_days,
      count(o.id) FILTER (WHERE o.status='cancelled')::int AS cancelled, count(o.id) FILTER (WHERE o.status='rejected')::int AS rejected, count(o.id)::int AS orders
    FROM equipment e LEFT JOIN orders o ON o.equipment_id=e.id AND o.created_at >= now() - ($2 || ' days')::interval
    WHERE e.owner_id=$1 AND e.status<>'deleted' GROUP BY e.id ORDER BY revenue DESC`, [id, String(d)])).rows
    .map(x => ({ ...x, utilization: Math.round(x.rent_days / d * 100) }));
  const monthly = (await q(`SELECT to_char(date_trunc('month', created_at),'YYYY-MM') AS month, sum(total - COALESCE((pricing->>'fee')::bigint,0))::bigint AS revenue
    FROM orders WHERE owner_id=$1 AND status IN ('active','returning','completed') AND created_at >= now() - interval '12 months' GROUP BY 1 ORDER BY 1`, [id])).rows;
  const rating = await one('SELECT rating, rating_count FROM users WHERE id=$1', [id]);
  const totals = perItem.reduce((a, x) => ({ revenue: a.revenue + x.revenue, orders: a.orders + x.orders, cancelled: a.cancelled + x.cancelled, rejected: a.rejected + x.rejected }), { revenue: 0, orders: 0, cancelled: 0, rejected: 0 });
  res.json({ days: d, fee: s.fee, totals: { ...totals, cancelRate: totals.orders ? Math.round(totals.cancelled / totals.orders * 100) : 0, rejectRate: totals.orders ? Math.round(totals.rejected / totals.orders * 100) : 0 }, perItem, monthly, rating });
}));
r.get('/renter', wrap(async (req, res) => {
  const d = days(req), id = req.user.id;
  const byProject = (await q(`SELECT COALESCE(project,'—') AS project, sum(total)::bigint AS spent, count(*)::int AS orders FROM orders WHERE renter_id=$1 AND status NOT IN ('cancelled','rejected') AND created_at >= now() - ($2 || ' days')::interval GROUP BY 1 ORDER BY spent DESC`, [id, String(d)])).rows;
  const topEquipment = (await q(`SELECT e.sub, count(*)::int AS n FROM orders o JOIN equipment e ON e.id=o.equipment_id WHERE o.renter_id=$1 AND o.status NOT IN ('cancelled','rejected') GROUP BY 1 ORDER BY n DESC LIMIT 10`, [id])).rows;
  const monthly = (await q(`SELECT to_char(date_trunc('month', created_at),'YYYY-MM') AS month, sum(paid)::bigint AS spent FROM orders WHERE renter_id=$1 AND created_at >= now() - interval '12 months' GROUP BY 1 ORDER BY 1`, [id])).rows;
  res.json({ days: d, byProject, topEquipment, monthly, total: byProject.reduce((a, x) => a + x.spent, 0) });
}));
r.get('/admin', wrap(async (req, res) => {
  if (req.role !== 'admin') return res.status(403).json({ error: "Ruxsat yo'q" });
  const d = days(req), s = await getSettings();
  const c = await one(`SELECT (SELECT count(*) FROM users WHERE status<>'deleted')::int AS users, (SELECT count(*) FROM users WHERE created_at >= now() - ($1 || ' days')::interval)::int AS new_users,
    (SELECT count(*) FROM equipment WHERE status IN ('active','rented'))::int AS equipment, (SELECT count(*) FROM orders WHERE created_at >= now() - ($1 || ' days')::interval)::int AS orders,
    (SELECT COALESCE(sum(total),0) FROM orders WHERE status IN ('active','returning','completed') AND created_at >= now() - ($1 || ' days')::interval)::bigint AS turnover,
    (SELECT COALESCE(sum((pricing->>'fee')::bigint),0) FROM orders WHERE status IN ('active','returning','completed') AND created_at >= now() - ($1 || ' days')::interval)::bigint AS commission,
    (SELECT count(*) FROM orders WHERE status='disputed')::int AS open_disputes,
    (SELECT count(*) FROM orders WHERE claim_status='resolved' AND updated_at >= now() - ($1 || ' days')::interval)::int AS resolved_disputes`, [String(d)]);
  const byCategory = (await q(`SELECT e.category_id, count(DISTINCT e.id)::int AS supply, count(o.id)::int AS demand FROM equipment e LEFT JOIN orders o ON o.equipment_id=e.id AND o.created_at >= now() - ($1 || ' days')::interval WHERE e.status IN ('active','rented') GROUP BY 1 ORDER BY demand DESC`, [String(d)])).rows;
  const byCity = (await q(`SELECT e.city, count(o.id)::int AS orders FROM orders o JOIN equipment e ON e.id=o.equipment_id WHERE o.created_at >= now() - ($1 || ' days')::interval GROUP BY 1 ORDER BY 2 DESC`, [String(d)])).rows;
  res.json({ days: d, fee: s.fee, counters: c, byCategory, byCity });
}));
export default r;
