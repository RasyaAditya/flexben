import { addYears, yearOf } from './dates.js';
import { badRequest } from './errors.js';

/**
 * Aturan hitung Flexben, dipindahkan dari modul Flexben HRMS (FlxRules).
 * Semua fungsi murni supaya mudah dites tanpa database. Nilai uang memakai rupiah bulat.
 */

export const REGISTRATION_ACTIVE = 'ACTIVE';
export const REGISTRATION_CANCELLED = 'CANCELLED';
export const REIMB_RECORDED = 'RECORDED';
export const REIMB_CANCELLED = 'CANCELLED';

/** Annual leave can be exchanged for at most this many days per period, whatever the grade table says. */
export const ANNUAL_MAX_DAYS = 6;
export const SPECIAL_MAX_DAYS = 12;
export const SPECIAL_MIN_GRADE = 2;
export const MAX_GRADE = 12;
export const MAX_DAYS_INPUT = 365;
export const MAX_NUMBER_LENGTH = 100;
export const MAX_AMOUNT = 1_000_000_000;

const SPECIAL_FROM_YEARS = 5;
const SPECIAL_TO_YEARS = 8;
const LONG_SERVICE_YEARS = 10;
const PHONE = /^\+?\d{8,15}$/;

/** Menyeragamkan teks kunci: trim, huruf besar, spasi ganda dibuang. */
export function key(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim().replace(/\s+/g, ' ').toUpperCase();
}

export function isLongService(hireDate, today) {
  return Boolean(hireDate) && today >= addYears(hireDate, LONG_SERVICE_YEARS);
}

export function longServiceLimit(grade) {
  if (grade === 12) return 14;
  if (grade >= 8 && grade < 12) return 12;
  if (grade >= 3 && grade < 8) return 10;
  if (grade >= 1 && grade < 3) return 8;
  return null;
}

/**
 * Batas hari cuti tahunan. Masa kerja 10 tahun ke atas memakai batas tetap per grade,
 * otherwise from the limit table (under or over 5 years). null when the grade has no rule.
 */
export function annualLimit(grade, hireDate, today, limitRow) {
  const raw = rawAnnualLimit(grade, hireDate, today, limitRow);
  return raw === null ? null : capAnnual(raw);
}

/** Applies the global exchange cap (ANNUAL_MAX_DAYS) to a grade limit. */
export const capAnnual = (days) => (days === null || days === undefined ? null : Math.min(days, ANNUAL_MAX_DAYS));

function rawAnnualLimit(grade, hireDate, today, limitRow) {
  if (isLongService(hireDate, today)) return longServiceLimit(grade);
  if (!limitRow) return null;
  const overFive = Boolean(hireDate) && today >= addYears(hireDate, SPECIAL_FROM_YEARS);
  return overFive ? limitRow.max_over_5y : limitRow.max_under_5y;
}

/** Special reward leave is only for FTE, 5 to 8 years of service, grade 2 to 12. */
export function inSpecialWindow(workerStatus, grade, hireDate, today) {
  if (!hireDate || key(workerStatus) !== 'FTE') return false;
  if (grade < SPECIAL_MIN_GRADE || grade > MAX_GRADE) return false;
  return today >= addYears(hireDate, SPECIAL_FROM_YEARS) && today <= addYears(hireDate, SPECIAL_TO_YEARS);
}

export const specialFromYear = (hireDate) => yearOf(addYears(hireDate, SPECIAL_FROM_YEARS));
export const specialToYear = (hireDate) => yearOf(addYears(hireDate, SPECIAL_TO_YEARS));
export const specialRemaining = (approvedDays) => Math.max(0, SPECIAL_MAX_DAYS - approvedDays);

export function daysAmount(days, perDay) {
  if (!Number.isFinite(days) || days <= 0 || !Number.isFinite(perDay)) return 0;
  return Math.round(days * perDay);
}

/** Balance = the period limit minus what was used, never below zero. */
export function balance(entitlement, used) {
  return Math.max(0, (Number(entitlement) || 0) - (Number(used) || 0));
}

/** Matching Formula row; on duplicates the highest id wins. */
export function latestFormula(matches) {
  if (!matches || matches.length === 0) return null;
  return matches.reduce((a, b) => (b.id > a.id ? b : a));
}

// ── Validasi input ──────────────────────────────────────────────

/** Positive whole number from the input (number or numeric text), or null when invalid. */
export function toPositiveInt(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function validateSelection(sel) {
  const leave = sel.leave === true;
  const longLeave = sel.longLeave === true;
  const medical = sel.medical === true;
  const termlife = sel.termlife === true;
  if (!leave && !longLeave && !medical && !termlife) {
    throw badRequest('Select at least one benefit');
  }
  const daysLeave = leave ? toPositiveInt(sel.daysLeave) : 0;
  const daysLongLeave = longLeave ? toPositiveInt(sel.daysLongLeave) : 0;
  if (leave && (daysLeave === null || daysLeave > MAX_DAYS_INPUT)) {
    throw badRequest('Annual Leave days must be a whole number greater than 0');
  }
  if (longLeave && (daysLongLeave === null || daysLongLeave > MAX_DAYS_INPUT)) {
    throw badRequest('Special Reward Leave days must be a whole number greater than 0');
  }
  return { leave, longLeave, medical, termlife, daysLeave, daysLongLeave };
}

export function validateReimbNumber(purpose, raw) {
  const number = raw === null || raw === undefined ? '' : String(raw).trim();
  if (!number) {
    throw badRequest(purpose.needs_phone ? 'Phone number is required' : 'Invoice number is required');
  }
  if (number.length > MAX_NUMBER_LENGTH) {
    throw badRequest(`The number must not exceed ${MAX_NUMBER_LENGTH} characters`);
  }
  if (purpose.needs_phone && !PHONE.test(number)) {
    throw badRequest('Invalid phone number (8 to 15 digits)');
  }
  return number;
}

export function validateAmount(raw) {
  const amount = toPositiveInt(raw);
  if (amount === null) throw badRequest('The reimbursement amount must be a whole rupiah value greater than 0');
  if (amount > MAX_AMOUNT) throw badRequest('The reimbursement amount is too large');
  return amount;
}

export const isPdf = (buffer) => Buffer.isBuffer(buffer) && buffer.length >= 5 && buffer.subarray(0, 5).toString('latin1') === '%PDF-';

/** Amount of each benefit from a validated selection. perDay and formula may be null when unused. */
export function registrationAmounts(sel, perDay, formula) {
  const amountLeave = sel.leave ? daysAmount(sel.daysLeave, perDay) : 0;
  const amountLongLeave = sel.longLeave ? daysAmount(sel.daysLongLeave, perDay) : 0;
  const amountMedical = sel.medical && formula ? formula.medical_amount : 0;
  const amountTermlife = sel.termlife && formula ? formula.termlife_amount : 0;
  return {
    amountLeave,
    amountLongLeave,
    amountMedical,
    amountTermlife,
    total: amountLeave + amountLongLeave + amountMedical + amountTermlife,
  };
}
