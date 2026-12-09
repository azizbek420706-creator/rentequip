import { createApp } from './app.js';
import { config } from './config.js';
import { startJobs } from './jobs.js';
import { pool } from './db.js';
const app = createApp();
const server = app.listen(config.port, () => console.log(`RentEquip API: http://localhost:${config.port}  (${config.env})`));
startJobs(config.jobsIntervalMs);
const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGTERM', stop); process.on('SIGINT', stop);
