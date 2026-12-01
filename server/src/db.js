import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PURPOSES } from './purposes.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profile (
  person_number   TEXT PRIMARY KEY,
  full_name       TEXT NOT NULL,
  email           TEXT,
  department      TEXT,
  entity          TEXT,
  hire_date       TEXT NOT NULL,
  worker_status   TEXT NOT NULL,
  sales_non_sales TEXT NOT NULL,
  grade           INTEGER NOT NULL,
  gender          TEXT NOT NULL,
  marital_status  TEXT NOT NULL,
  marital_label   TEXT,
  spouse_coverage TEXT NOT NULL,
  child_coverage  TEXT NOT NULL,
  active          INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS period (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  batch              INTEGER NOT NULL,
  start_date         TEXT NOT NULL,
  end_date           TEXT NOT NULL,
  active             INTEGER NOT NULL DEFAULT 0,
  registration_open       INTEGER NOT NULL DEFAULT 0,
  reimbursement_open INTEGER NOT NULL DEFAULT 0,
  limit_enabled      INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS leave_value (
  grade  INTEGER PRIMARY KEY,
  amount INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS leave_limit (
  grade        INTEGER PRIMARY KEY,
  max_under_5y INTEGER NOT NULL,
  max_over_5y  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS formula (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  worker_status   TEXT NOT NULL,
  sales_non_sales TEXT NOT NULL,
  grade           INTEGER NOT NULL,
  gender          TEXT NOT NULL,
  spouse_coverage TEXT NOT NULL,
  child_coverage  TEXT NOT NULL,
  marital_status  TEXT NOT NULL,
  medical_amount  INTEGER NOT NULL DEFAULT 0,
  termlife_amount INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_formula_lookup ON formula (worker_status, sales_non_sales, grade, gender, marital_status);
CREATE TABLE IF NOT EXISTS purpose (
  code        TEXT PRIMARY KEY,
  purpose     TEXT NOT NULL,
  needs_phone INTEGER NOT NULL DEFAULT 0,
  needs_file  INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1,
  sort_order  INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS registration (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  period_id       INTEGER NOT NULL REFERENCES period(id),
  period_year     INTEGER NOT NULL,
  batch           INTEGER NOT NULL,
  person_number   TEXT NOT NULL REFERENCES profile(person_number),
  is_leave        INTEGER NOT NULL DEFAULT 0,
  is_long_leave   INTEGER NOT NULL DEFAULT 0,
  is_medical      INTEGER NOT NULL DEFAULT 0,
  is_termlife     INTEGER NOT NULL DEFAULT 0,
  days_leave      INTEGER NOT NULL DEFAULT 0,
  days_long_leave INTEGER NOT NULL DEFAULT 0,
  amount_leave      INTEGER NOT NULL DEFAULT 0,
  amount_long_leave INTEGER NOT NULL DEFAULT 0,
  amount_medical    INTEGER NOT NULL DEFAULT 0,
  amount_termlife   INTEGER NOT NULL DEFAULT 0,
  total_amount      INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'ACTIVE',
  registered_on    TEXT NOT NULL,
  registered_at    TEXT NOT NULL,
  cancelled_at    TEXT
);
CREATE INDEX IF NOT EXISTS ix_registration_person ON registration (person_number, period_year, status);
CREATE TABLE IF NOT EXISTS entitlement (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  person_number   TEXT NOT NULL REFERENCES profile(person_number),
  registration_id      INTEGER REFERENCES registration(id),
  period_year     INTEGER NOT NULL,
  batch           INTEGER NOT NULL,
  annual_leave    INTEGER NOT NULL DEFAULT 0,
  special_reward  INTEGER NOT NULL DEFAULT 0,
  medical         INTEGER NOT NULL DEFAULT 0,
  termlife        INTEGER NOT NULL DEFAULT 0,
  total           INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_entitlement_person ON entitlement (person_number, period_year);
CREATE TABLE IF NOT EXISTS reimbursement (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  period_id           INTEGER NOT NULL REFERENCES period(id),
  period_year         INTEGER NOT NULL,
  person_number       TEXT NOT NULL REFERENCES profile(person_number),
  purpose_code        TEXT NOT NULL REFERENCES purpose(code),
  purpose             TEXT NOT NULL,
  invoice_or_phone_no TEXT NOT NULL,
  amount              INTEGER NOT NULL,
  balance_after       INTEGER NOT NULL,
  status              TEXT NOT NULL DEFAULT 'RECORDED',
  submitted_at        TEXT NOT NULL,
  cancelled_at        TEXT,
  notes               TEXT
);
CREATE INDEX IF NOT EXISTS ix_reimb_person ON reimbursement (person_number, period_year, status);
CREATE INDEX IF NOT EXISTS ix_reimb_number ON reimbursement (invoice_or_phone_no, status);
CREATE TABLE IF NOT EXISTS reimb_file (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  reimbursement_id INTEGER NOT NULL REFERENCES reimbursement(id) ON DELETE CASCADE,
  stored_name      TEXT NOT NULL,
  original_name    TEXT NOT NULL,
  size_bytes       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_file_reimb ON reimb_file (reimbursement_id);
`;

/** Adds columns introduced after the first release to databases created earlier. */
function migrate(db) {
  const cols = db.prepare('PRAGMA table_info(profile)').all().map((c) => c.name);
  if (!cols.includes('marital_label')) db.exec('ALTER TABLE profile ADD COLUMN marital_label TEXT');
  const purposeCols = db.prepare('PRAGMA table_info(purpose)').all().map((c) => c.name);
  if (!purposeCols.includes('needs_file')) db.exec('ALTER TABLE purpose ADD COLUMN needs_file INTEGER NOT NULL DEFAULT 0');
  syncPurposes(db);
}

/**
 * An existing database keeps its history, but the purpose list becomes the current one:
 * new purposes are added, old ones are switched off (old reimbursements keep their label).
 */
export function syncPurposes(db) {
  const existing = db.prepare('SELECT COUNT(*) AS n FROM purpose').get().n;
  if (existing === 0) return; // an empty database is filled by the seed
  const upsert = db.prepare(`INSERT INTO purpose (code, purpose, needs_phone, needs_file, active, sort_order) VALUES (?, ?, ?, ?, 1, ?)
    ON CONFLICT(code) DO UPDATE SET purpose = excluded.purpose, needs_phone = excluded.needs_phone, needs_file = excluded.needs_file, active = 1, sort_order = excluded.sort_order`);
  PURPOSES.forEach(([code, label, phone, file], i) => upsert.run(code, label, phone, file, i + 1));
  const keep = PURPOSES.map(([code]) => `'${code}'`).join(',');
  db.exec(`UPDATE purpose SET active = 0 WHERE code NOT IN (${keep})`);
}

/** Opens the SQLite database (':memory:' for tests) and makes sure the schema exists. */
export function openDb(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA journal_mode = WAL');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Runs fn in one transaction; rolls back if fn throws. */
export function inTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export const one = (db, sql, ...params) => db.prepare(sql).get(...params);
export const all = (db, sql, ...params) => db.prepare(sql).all(...params);
export const run = (db, sql, ...params) => db.prepare(sql).run(...params);
