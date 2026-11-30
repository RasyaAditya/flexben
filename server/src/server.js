import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { todayJakarta } from './dates.js';
import { openDb } from './db.js';
import { isEmpty, seedDatabase } from './seed.js';

const config = loadConfig();
const db = openDb(config.dbPath);

if (config.seedOnEmpty && isEmpty(db)) {
  seedDatabase(db, todayJakarta());
  console.log('[flexben] database is empty, dummy data loaded');
}
if (!process.env.SHARED_SECRET && !config.demoMode) {
  console.warn('[flexben] WARNING: SHARED_SECRET is not set, use a long random value in production');
}

const app = createApp({ db, config });
const server = app.listen(config.port, () => {
  console.log(`[flexben] running at ${config.publicUrl} (port ${config.port}, demo=${config.demoMode})`);
});

const stop = () => server.close(() => { db.close(); process.exit(0); });
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
