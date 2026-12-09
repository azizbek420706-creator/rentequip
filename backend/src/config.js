import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
export const ROOT = fileURLToPath(new URL('../', import.meta.url));
dotenv.config({ path: path.join(ROOT, '.env') });
const env = process.env;
export const config = {
  env: env.NODE_ENV || 'development',
  port: +(env.PORT || 4000),
  databaseUrl: env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/rentequip',
  jwtSecret: env.JWT_SECRET || (env.NODE_ENV === 'production' ? null : 'dev-only-secret-change-me'),
  jwtTtl: env.JWT_TTL || '7d',
  corsOrigins: (env.CORS_ORIGINS || '*').split(',').map(s => s.trim()),
  uploadDir: path.resolve(ROOT, env.UPLOAD_DIR || 'uploads'),
  publicUrl: env.PUBLIC_URL || '',
  jobsIntervalMs: +(env.JOBS_INTERVAL_MS || 60000),
  frontendDir: env.FRONTEND_DIR || "../frontend",
  serveFrontend: env.SERVE_FRONTEND !== "false",
  tileHosts: (env.TILE_HOSTS || "").split(",").map(s => s.trim()).filter(Boolean)
};
if (!config.jwtSecret) throw new Error('JWT_SECRET muhit o\'zgaruvchisi production rejimida majburiy');
export const isDev = config.env !== 'production';
