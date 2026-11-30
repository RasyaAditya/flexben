import { all, one } from '../db.js';
import { key, latestFormula, annualLimit } from '../rules.js';

export const getProfile = (db, personNumber) =>
  one(db, 'SELECT * FROM profile WHERE person_number = ? AND active = 1', String(personNumber));

export const activePeriod = (db) => one(db, 'SELECT * FROM period WHERE active = 1 ORDER BY id DESC LIMIT 1');

export const leaveValuePerDay = (db, grade) => one(db, 'SELECT amount FROM leave_value WHERE grade = ?', grade)?.amount ?? null;

export const leaveLimitRow = (db, grade) => one(db, 'SELECT * FROM leave_limit WHERE grade = ?', grade);

export function formulaFor(db, p) {
  const rows = all(db,
    `SELECT * FROM formula WHERE worker_status = ? AND sales_non_sales = ? AND grade = ? AND gender = ?
       AND spouse_coverage = ? AND child_coverage = ? AND marital_status = ?`,
    key(p.worker_status), key(p.sales_non_sales), p.grade, key(p.gender),
    key(p.spouse_coverage), key(p.child_coverage), key(p.marital_status));
  return latestFormula(rows);
}

export const annualLimitFor = (db, p, today) =>
  annualLimit(p.grade, p.hire_date, today, leaveLimitRow(db, p.grade));

export const periodResponse = (p) => p && ({
  id: p.id,
  batch: p.batch,
  startDate: p.start_date,
  endDate: p.end_date,
  active: Boolean(p.active),
  registrationOpen: Boolean(p.registration_open),
  reimbursementOpen: Boolean(p.reimbursement_open),
  limitEnabled: Boolean(p.limit_enabled),
  year: Number(p.start_date.slice(0, 4)),
});
