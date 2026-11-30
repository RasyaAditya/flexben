import { loadConfig } from './config.js';
import { todayJakarta } from './dates.js';
import { clearAll, seedDatabase } from './seed.js';
import { openDb } from './db.js';

const config = loadConfig();
const db = openDb(config.dbPath);
clearAll(db);
seedDatabase(db, todayJakarta());
console.log(`Dummy data loaded into ${config.dbPath}`);
