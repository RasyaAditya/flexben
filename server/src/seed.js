import { inTransaction, one, run } from './db.js';
import { addYears } from './dates.js';
import { requestAmounts } from './rules.js';
import { formulaFor, leaveValuePerDay } from './services/lookups.js';

/**
 * DUMMY DATA for testing. Every name, amount and rule here is only an example,
 * not real employee data or real policy. Replace it with real data before going live.
 * Periods follow the Flexben fiscal year: 1 April to 31 March.
 */

const PURPOSES = [
  ['KCM', 'Eyeglasses and Lenses', 0],
  ['GYM', 'Gym Membership', 0],
  ['MCU', 'Medical Check-up', 0],
  ['GIG', 'Dental Care', 0],
  ['VIT', 'Vitamins and Supplements', 0],
  ['OLR', 'Sports Equipment', 0],
  ['ELM', 'Online Course', 0],
  ['PLS', 'Mobile Credit and Data Plan', 1],
];

const EMPLOYEES = [
  { pn: '100000', name: 'Dhanu Koentoro Djati', dept: 'Human Resources', grade: 6, years: 12, status: 'FTE', sales: 'NON SALES', gender: 'MALE', marital: 'MARRIED', spouse: 'Y', child: 'N' },
  { pn: '100001', name: 'Andi Pratama', dept: 'Information Technology', grade: 5, years: 6, status: 'FTE', sales: 'NON SALES', gender: 'MALE', marital: 'MARRIED', spouse: 'Y', child: 'Y' },
  { pn: '100002', name: 'Siti Rahmawati', dept: 'Finance', grade: 8, years: 11, status: 'FTE', sales: 'NON SALES', gender: 'FEMALE', marital: 'MARRIED', spouse: 'Y', child: 'N' },
  { pn: '100003', name: 'Budi Santoso', dept: 'Marketing', grade: 3, years: 1, status: 'FTE', sales: 'SALES', gender: 'MALE', marital: 'SINGLE', spouse: 'N', child: 'N' },
  { pn: '100004', name: 'Dewi Lestari', dept: 'Human Resources', grade: 6, years: 4, status: 'FTE', sales: 'NON SALES', gender: 'FEMALE', marital: 'MARRIED', spouse: 'N', child: 'Y' },
  { pn: '100005', name: 'Rizky Fadillah', dept: 'Operations', grade: 10, years: 7, status: 'FTE', sales: 'NON SALES', gender: 'MALE', marital: 'MARRIED', spouse: 'Y', child: 'Y' },
  { pn: '100006', name: 'Maya Kusuma', dept: 'Customer Service', grade: 2, years: 2, status: 'PKWT', sales: 'NON SALES', gender: 'FEMALE', marital: 'SINGLE', spouse: 'N', child: 'N' },
  { pn: '100007', name: 'Nadia Putri', dept: 'Legal', grade: 7, years: 9, status: 'FTE', sales: 'NON SALES', gender: 'FEMALE', marital: 'SINGLE', spouse: 'N', child: 'N' },
];

const MARITAL_COMBOS = [['SINGLE', 'N', 'N'], ['MARRIED', 'N', 'N'], ['MARRIED', 'Y', 'N'], ['MARRIED', 'N', 'Y'], ['MARRIED', 'Y', 'Y']];

const leaveValue = (grade) => 100_000 + grade * 150_000;
const leaveUnder5 = (grade) => Math.min(12, 8 + Math.ceil(grade / 3));
const medicalAmount = (grade, spouse, child) => 1_500_000 + grade * 250_000 + (spouse === 'Y' ? 750_000 : 0) + (child === 'Y' ? 500_000 : 0);
const termlifeAmount = (grade) => 1_000_000 + grade * 150_000;

/** Fixed amounts from the HRMS for the default demo user (grade 6, FTE, K0 - Spouse Covered). */
const DEFAULT_USER_FORMULA = { medical: 7_601_000, termlife: 781_875 };

const maritalLabel = (marital, spouse, child) => {
  if (marital === 'SINGLE') return 'TK0 - Single';
  if (spouse === 'Y' && child === 'Y') return 'K1 - Spouse & Child Covered';
  if (spouse === 'Y') return 'K0 - Spouse Covered';
  if (child === 'Y') return 'K0 - Child Covered';
  return 'K0 - Married, No Coverage';
};

/** Fiscal year (start year) that contains the date: April to March. */
export const fiscalYearOf = (iso) => {
  const y = Number(iso.slice(0, 4));
  return Number(iso.slice(5, 7)) >= 4 ? y : y - 1;
};

const isoAt = (date, hour = 9) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+07:00`).toISOString();

export function clearAll(db) {
  inTransaction(db, () => {
    for (const t of ['reimb_file', 'reimbursement', 'entitlement', 'request', 'formula', 'purpose',
      'leave_limit', 'leave_value', 'period', 'profile']) {
      run(db, `DELETE FROM ${t}`);
    }
    run(db, "DELETE FROM sqlite_sequence WHERE name IN ('period','formula','request','entitlement','reimbursement','reimb_file')");
  });
}

export const isEmpty = (db) => one(db, 'SELECT COUNT(*) AS n FROM profile').n === 0;

function seedMaster(db, today) {
  const year = fiscalYearOf(today);
  for (let g = 1; g <= 12; g += 1) {
    run(db, 'INSERT INTO leave_value (grade, amount) VALUES (?, ?)', g, leaveValue(g));
    run(db, 'INSERT INTO leave_limit (grade, max_under_5y, max_over_5y) VALUES (?, ?, ?)', g, leaveUnder5(g), leaveUnder5(g) + 2);
  }
  PURPOSES.forEach(([code, purpose, phone], i) =>
    run(db, 'INSERT INTO purpose (code, purpose, needs_phone, active, sort_order) VALUES (?, ?, ?, 1, ?)', code, purpose, phone, i + 1));
  const insertFormula = db.prepare(
    `INSERT INTO formula (worker_status, sales_non_sales, grade, gender, spouse_coverage, child_coverage, marital_status, medical_amount, termlife_amount)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const status of ['FTE', 'PKWT']) {
    for (const sales of ['NON SALES', 'SALES']) {
      for (let g = 1; g <= 12; g += 1) {
        for (const gender of ['MALE', 'FEMALE']) {
          for (const [marital, spouse, child] of MARITAL_COMBOS) {
            insertFormula.run(status, sales, g, gender, spouse, child, marital, medicalAmount(g, spouse, child), termlifeAmount(g));
          }
        }
      }
    }
  }
  run(db, 'INSERT INTO period (batch, start_date, end_date, active, request_open, reimbursement_open, limit_enabled) VALUES (1, ?, ?, 0, 0, 0, 1)',
    `${year - 1}-04-01`, `${year}-03-31`);
  run(db, 'INSERT INTO period (batch, start_date, end_date, active, request_open, reimbursement_open, limit_enabled) VALUES (1, ?, ?, 1, 1, 1, 1)',
    `${year}-04-01`, `${year + 1}-03-31`);
  run(db,
    `UPDATE formula SET medical_amount = ?, termlife_amount = ?
      WHERE worker_status = 'FTE' AND sales_non_sales = 'NON SALES' AND grade = 6 AND gender = 'MALE'
        AND spouse_coverage = 'Y' AND child_coverage = 'N' AND marital_status = 'MARRIED'`,
    DEFAULT_USER_FORMULA.medical, DEFAULT_USER_FORMULA.termlife);
  for (const e of EMPLOYEES) {
    run(db,
      `INSERT INTO profile (person_number, full_name, email, department, entity, hire_date, worker_status, sales_non_sales, grade, gender, marital_status, marital_label, spouse_coverage, child_coverage)
       VALUES (?, ?, ?, ?, 'AXA Financial Indonesia', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      e.pn, e.name, `${e.name.toLowerCase().replace(/\s+/g, '.')}@example.com`, e.dept,
      addYears(today, -e.years), e.status, e.sales, e.grade, e.gender, e.marital,
      maritalLabel(e.marital, e.spouse, e.child), e.spouse, e.child);
  }
}

/** Date inside the fiscal year starting in `fy` (MM-DD, April to March), never later than today. */
const when = (fy, monthDay, today) => {
  const month = Number(monthDay.slice(0, 2));
  const d = `${month >= 4 ? fy : fy + 1}-${monthDay}`;
  return d > today ? today : d;
};

function addRequest(db, pn, periodYear, date, sel, { cancelled = false } = {}) {
  const profile = one(db, 'SELECT * FROM profile WHERE person_number = ?', pn);
  const period = one(db, 'SELECT * FROM period WHERE start_date LIKE ?', `${periodYear}-%`);
  const perDay = leaveValuePerDay(db, profile.grade);
  const amounts = requestAmounts(sel, perDay, formulaFor(db, profile));
  const res = run(db,
    `INSERT INTO request (period_id, period_year, batch, person_number, is_leave, is_long_leave, is_medical, is_termlife,
       days_leave, days_long_leave, amount_leave, amount_long_leave, amount_medical, amount_termlife, total_amount,
       status, requested_on, requested_at, cancelled_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    period.id, periodYear, period.batch, pn, +sel.leave, +sel.longLeave, +sel.medical, +sel.termlife,
    sel.daysLeave || 0, sel.daysLongLeave || 0, amounts.amountLeave, amounts.amountLongLeave,
    amounts.amountMedical, amounts.amountTermlife, amounts.total,
    cancelled ? 'CANCELLED' : 'ACTIVE', date, isoAt(date), cancelled ? isoAt(date, 15) : null);
  if (!cancelled) {
    run(db,
      `INSERT INTO entitlement (person_number, request_id, period_year, batch, annual_leave, special_reward, medical, termlife, total, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      pn, res.lastInsertRowid, periodYear, period.batch, amounts.amountLeave, amounts.amountLongLeave,
      amounts.amountMedical, amounts.amountTermlife, amounts.total, isoAt(date));
  }
}

function addReimb(db, pn, periodYear, date, purposeCode, number, amount, { cancelled = false, notes = null } = {}) {
  const purpose = one(db, 'SELECT * FROM purpose WHERE code = ?', purposeCode);
  const period = one(db, 'SELECT * FROM period WHERE start_date LIKE ?', `${periodYear}-%`);
  const entitlement = one(db, 'SELECT COALESCE(SUM(total), 0) AS s FROM entitlement WHERE person_number = ? AND period_year = ?', pn, periodYear).s;
  const used = one(db, "SELECT COALESCE(SUM(amount), 0) AS s FROM reimbursement WHERE person_number = ? AND period_year = ? AND status = 'RECORDED'", pn, periodYear).s;
  const after = Math.max(0, entitlement - used - (cancelled ? 0 : amount));
  if (!cancelled && amount > entitlement - used) {
    throw new Error(`Inconsistent seed: reimbursement ${number} exceeds the balance of ${pn}`);
  }
  run(db,
    `INSERT INTO reimbursement (period_id, period_year, person_number, purpose_code, purpose, invoice_or_phone_no, amount,
       balance_after, status, submitted_at, cancelled_at, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    period.id, periodYear, pn, purpose.code, purpose.purpose, number, amount, after,
    cancelled ? 'CANCELLED' : 'RECORDED', isoAt(date, 10), cancelled ? isoAt(date, 16) : null, notes);
}

function seedHistory(db, today) {
  const y = fiscalYearOf(today);
  const p = y - 1;
  // Previous period (April p to March y)
  addRequest(db, '100001', p, `${p}-05-04`, { leave: true, daysLeave: 4, longLeave: false, medical: true, termlife: true });
  addReimb(db, '100001', p, `${p}-07-12`, 'MCU', 'INV-MCU-2301', 2_400_000);
  addReimb(db, '100001', p, `${p}-11-20`, 'KCM', 'INV-KCM-0912', 1_850_000);
  addRequest(db, '100002', p, `${p}-04-10`, { leave: true, daysLeave: 6, longLeave: false, medical: true, termlife: false });
  addReimb(db, '100002', p, `${p}-09-18`, 'GYM', 'GYM-2025-118', 1_200_000);
  // Current period (April y to March y+1)
  addRequest(db, '100000', y, when(y, '04-10', today), { leave: true, daysLeave: 6, longLeave: false, medical: true, termlife: true });
  addReimb(db, '100000', y, when(y, '06-18', today), 'MCU', 'INV-MCU-0618', 2_500_000);
  addReimb(db, '100000', y, when(y, '08-12', today), 'KCM', 'INV-KCM-0812', 1_800_000);
  addReimb(db, '100000', y, when(y, '09-25', today), 'GYM', `GYM-${y}-0925`, 1_200_000);
  addReimb(db, '100000', y, when(y, '10-30', today), 'PLS', '081234567800', 300_000);
  addRequest(db, '100001', y, when(y, '04-06', today), { leave: true, daysLeave: 5, longLeave: true, daysLongLeave: 3, medical: true, termlife: true });
  addReimb(db, '100001', y, when(y, '05-14', today), 'GYM', `GYM-${y}-0514`, 1_500_000);
  addReimb(db, '100001', y, when(y, '06-22', today), 'KCM', 'INV-KCM-2206', 2_100_000);
  addReimb(db, '100001', y, when(y, '07-30', today), 'PLS', '081234567801', 350_000);
  addReimb(db, '100001', y, when(y, '09-09', today), 'VIT', 'INV-VIT-0909', 450_000, { cancelled: true, notes: 'Cancelled: wrong amount entered' });
  addReimb(db, '100001', y, when(y, '10-22', today), 'MCU', 'INV-MCU-1022', 2_750_000);
  addRequest(db, '100002', y, when(y, '04-12', today), { leave: true, daysLeave: 8, longLeave: false, medical: true, termlife: false });
  addReimb(db, '100002', y, when(y, '05-08', today), 'GIG', 'INV-GIG-0508', 1_950_000);
  addReimb(db, '100002', y, when(y, '08-15', today), 'PLS', '081234567802', 500_000);
  addRequest(db, '100004', y, when(y, '04-20', today), { leave: true, daysLeave: 3, longLeave: false, medical: false, termlife: false }, { cancelled: true });
  addRequest(db, '100004', y, when(y, '05-03', today), { leave: false, longLeave: false, medical: true, termlife: true });
  addReimb(db, '100004', y, when(y, '06-27', today), 'GYM', `GYM-${y}-0627`, 1_300_000);
  addRequest(db, '100005', y, when(y, '04-15', today), { leave: true, daysLeave: 10, longLeave: true, daysLongLeave: 6, medical: true, termlife: false });
  addReimb(db, '100005', y, when(y, '07-11', today), 'OLR', 'INV-OLR-0711', 3_200_000);
  addReimb(db, '100005', y, when(y, '09-05', today), 'MCU', 'INV-MCU-0905', 3_500_000);
  addReimb(db, '100005', y, when(y, '10-21', today), 'ELM', 'INV-ELM-1021', 1_750_000);
  // Maya already requested this month, so the request form shows the blocked message
  addRequest(db, '100006', y, today, { leave: false, longLeave: false, medical: true, termlife: false });
}

/** Fills an empty database with dummy data. today = YYYY-MM-DD (Jakarta). */
export function seedDatabase(db, today) {
  inTransaction(db, () => {
    seedMaster(db, today);
    seedHistory(db, today);
  });
}

