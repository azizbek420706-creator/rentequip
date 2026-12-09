import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import helmet from 'helmet';
import { config, ROOT } from './config.js';
import { one } from './db.js';
import { getSettings } from './services/settings.js';
import { errorHandler, wrap } from './middleware/errors.js';
import authRoutes from './routes/auth.js';
import equipmentRoutes from './routes/equipment.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import reportRoutes from './routes/reports.js';
import catalogRoutes from './routes/catalog.js';
import { users, notifications, requests } from './routes/misc.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  const tileHosts = ['https://tile.openstreetmap.org', 'https://*.tile.openstreetmap.org', 'https://server.arcgisonline.com', ...(config.tileHosts || [])];
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: { directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://cdnjs.cloudflare.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com', 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', ...tileHosts],
      connectSrc: ["'self'", 'https://nominatim.openstreetmap.org'],
      workerSrc: ["'self'"], manifestSrc: ["'self'"], frameAncestors: ["'self'"], upgradeInsecureRequests: null
    } }
  }));
  app.use(cors({ origin: config.corsOrigins.includes('*') ? true : config.corsOrigins, allowedHeaders: ['Content-Type', 'Authorization', 'X-Role'] }));
  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d' }));
  app.get('/api/health', wrap(async (req, res) => { const r = await one('SELECT version() AS v'); res.json({ ok: true, name: 'RentEquip API', version: '5.3.0', db: r.v.split(' ').slice(0, 2).join(' ') }); }));
  // Sayt ishlashi uchun kerak bo'lgan ochiq sozlamalar (kirish shart emas)
  app.get('/api/settings/public', wrap(async (req, res) => { const s = await getSettings(); const pick = ['replyH', 'payReviewH', 'holdM', 'freeH', 'refundD', 'reviewD', 'maint', 'minPw', 'maxFails', 'lockM']; res.json({ settings: Object.fromEntries(pick.map(k => [k, s[k]])) }); }));
  app.use('/api/auth', authRoutes);
  app.use('/api/categories', catalogRoutes);
  app.use('/api/equipment', equipmentRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/users', users);
  app.use('/api/notifications', notifications);
  app.use('/api/requests', requests);
  app.use('/api/reports', reportRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Bunday API manzil yo\'q' }));
  serveFrontend(app);
  app.use(errorHandler);
  return app;
}

/** Saytni (frontend papkasini) shu serverning o'zi ko'rsatadi: alohida veb-server shart emas.
    config.js shu yerda almashtiriladi — sayt API'ga avtomatik ulanadi. */
function serveFrontend(app) {
  if (!config.serveFrontend) return;
  const dir = path.resolve(ROOT, config.frontendDir);
  if (!fs.existsSync(path.join(dir, 'index.html'))) { console.warn(`Frontend topilmadi: ${dir} (FRONTEND_DIR ni tekshiring)`); return; }
  app.get('/js/config.js', (req, res) => {
    const src = fs.readFileSync(path.join(dir, 'js/config.js'), 'utf8').replace(/window\.RENTEQUIP_API\s*=\s*"";/, 'window.RENTEQUIP_API = location.origin;');
    res.type('application/javascript').set('Cache-Control', 'no-cache').send(src);
  });
  app.use(express.static(dir, { index: 'index.html', maxAge: '1d', setHeaders: (res, p) => { if (/sw\.js$|index\.html$/.test(p)) res.set('Cache-Control', 'no-cache'); } }));
  app.get(/^\/(?!api\/|uploads\/).*/, (req, res) => res.sendFile(path.join(dir, 'index.html')));
}
