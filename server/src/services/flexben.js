import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { all, inTransaction, one, run } from '../db.js';
import { monthOf, todayJakarta, yearOf } from '../dates.js';
import { badRequest, conflict, forbidden, notFound } from '../errors.js';
import * as R from '../rules.js';
import {
  activePeriod, annualLimitFor, formulaFor, getProfile, leaveLimitRow, leaveValuePerDay, periodResponse,
} from './lookups.js';

const REGISTER_FIRST = 'Please complete your Registration first to get your Flexben balance';
const REGISTRATION_LABEL = { ACTIVE: 'Active', CANCELLED: 'Cancelled' };
const REIMB_LABEL = { RECORDED: 'Recorded', CANCELLED: 'Cancelled' };
const MAX_NAME_LENGTH = 200;

const cleanName = (name) => String(name || 'attachment.pdf').replace(/[\\/\0\r\n]/g, '_').slice(0, MAX_NAME_LENGTH);

/** All Flexben business logic. Every function is synchronous (SQLite) and uses the person number from the session. */
export function createFlexbenService({ db, config, clock = () => new Date() }) {
  const today = () => todayJakarta(clock());
  const nowIso = () => clock().toISOString();

  function requireProfile(personNumber) {
    const p = getProfile(db, personNumber);
    if (!p) throw notFound('Your Flexben data is not available yet, please contact HR');
    return p;
  }

  function totals(personNumber, year) {
    const entitlement = one(db, 'SELECT COALESCE(SUM(total), 0) AS s FROM entitlement WHERE person_number = ? AND period_year = ?', personNumber, year).s;
    const used = one(db, "SELECT COALESCE(SUM(amount), 0) AS s FROM reimbursement WHERE person_number = ? AND period_year = ? AND status = 'RECORDED'", personNumber, year).s;
    return { entitlement, used, balance: R.balance(entitlement, used) };
  }

  const currentYear = () => {
    const p = activePeriod(db);
    return p ? yearOf(p.start_date) : yearOf(today());
  };

  // ── Profile and summary ──────────────────────────────────────

  function me(personNumber) {
    const p = requireProfile(personNumber);
    const period = activePeriod(db);
    return {
      personNumber: p.person_number,
      fullName: p.full_name,
      department: p.department,
      entity: p.entity,
      grade: p.grade,
      hireDate: p.hire_date,
      workerStatus: p.worker_status,
      maritalLabel: p.marital_label || p.marital_status,
      period: periodResponse(period),
    };
  }

  function summary(personNumber, yearInput) {
    requireProfile(personNumber);
    const years = all(db,
      `SELECT period_year AS y FROM entitlement WHERE person_number = ?
       UNION SELECT period_year FROM reimbursement WHERE person_number = ?
       UNION SELECT ?`, personNumber, personNumber, currentYear()).map((r) => r.y).sort((a, b) => b - a);
    const requested = Number(yearInput);
    const year = Number.isInteger(requested) && years.includes(requested) ? requested : currentYear();
    const t = totals(personNumber, year);
    const rows = all(db,
      `SELECT id, batch, annual_leave, special_reward, medical, termlife, total, created_at
         FROM entitlement WHERE person_number = ? AND period_year = ? ORDER BY id`, personNumber, year)
      .map((e) => ({
        id: e.id, batch: e.batch, annualLeave: e.annual_leave, specialReward: e.special_reward,
        medical: e.medical, termlife: e.termlife, total: e.total, createdAt: e.created_at,
      }));
    const recent = all(db,
      `SELECT * FROM reimbursement WHERE person_number = ? AND period_year = ?
        ORDER BY submitted_at DESC, id DESC LIMIT 5`, personNumber, year).map(toReimb);
    const count = one(db, "SELECT COUNT(*) AS n FROM reimbursement WHERE person_number = ? AND period_year = ? AND status = 'RECORDED'", personNumber, year).n;
    return {
      year, years, registered: isRegistered(personNumber, year),
      entitlement: t.entitlement, used: t.used, balance: t.balance,
      usedPercent: t.entitlement > 0 ? Math.min(100, Math.round((t.used / t.entitlement) * 100)) : 0,
      reimbursementCount: count, rows, recent,
    };
  }

  // ── Benefit registration ───────────────────────────────────────────

  function specialUsed(p) {
    return one(db,
      `SELECT COALESCE(SUM(days_long_leave), 0) AS s FROM registration
        WHERE person_number = ? AND status = 'ACTIVE' AND period_year BETWEEN ? AND ?`,
      p.person_number, R.specialFromYear(p.hire_date), R.specialToYear(p.hire_date)).s;
  }

  function isRegistered(personNumber, year) {
    return Boolean(one(db,
      "SELECT 1 AS x FROM registration WHERE person_number = ? AND period_year = ? AND status = 'ACTIVE' LIMIT 1",
      personNumber, year));
  }

  function leaveUsed(personNumber, year) {
    return one(db, "SELECT COALESCE(SUM(days_leave), 0) AS s FROM registration WHERE person_number = ? AND period_year = ? AND status = 'ACTIVE'", personNumber, year).s;
  }

  function registrationBlockedReason(personNumber, period) {
    if (!period) return 'There is no active Flexben period';
    if (!period.registration_open) return 'Flexben registration is currently closed';
    const already = one(db,
      "SELECT 1 AS x FROM registration WHERE person_number = ? AND status = 'ACTIVE' AND substr(registered_on, 1, 7) = ? LIMIT 1",
      personNumber, monthOf(today()));
    return already ? 'You already have an active registration this month' : null;
  }

  function registrationContext(personNumber) {
    const p = requireProfile(personNumber);
    const period = activePeriod(db);
    const now = today();
    const year = period ? yearOf(period.start_date) : yearOf(now);
    const limit = annualLimitFor(db, p, now);
    const special = R.inSpecialWindow(p.worker_status, p.grade, p.hire_date, now);
    const formula = formulaFor(db, p);
    const blocked = registrationBlockedReason(personNumber, period);
    return {
      period: periodResponse(period),
      canRegister: blocked === null,
      blockedReason: blocked,
      grade: p.grade,
      leaveValuePerDay: leaveValuePerDay(db, p.grade),
      annualLimit: limit,
      usedLeaveDays: leaveUsed(personNumber, year),
      limitEnabled: period ? Boolean(period.limit_enabled) : true,
      specialEligible: special,
      specialRemaining: special ? R.specialRemaining(specialUsed(p)) : 0,
      medicalAmount: formula ? formula.medical_amount : 0,
      termlifeAmount: formula ? formula.termlife_amount : 0,
    };
  }

  function submitRegistration(personNumber, body) {
    const p = requireProfile(personNumber);
    const period = activePeriod(db);
    const sel = R.validateSelection(body || {});
    return inTransaction(db, () => {
      const blocked = registrationBlockedReason(personNumber, period);
      if (blocked) throw conflict(blocked);
      const now = today();
      const year = yearOf(period.start_date);
      if (sel.leave) checkAnnualLimit(p, period, sel.daysLeave, now, year);
      if (sel.longLeave) checkSpecial(p, sel.daysLongLeave, now);
      const perDay = sel.leave || sel.longLeave ? leaveValuePerDay(db, p.grade) : null;
      if ((sel.leave || sel.longLeave) && perDay === null) {
        throw conflict(`The leave value for grade ${p.grade} has not been set, please contact HR`);
      }
      const formula = sel.medical || sel.termlife ? formulaFor(db, p) : null;
      if ((sel.medical || sel.termlife) && !formula) {
        throw conflict('The Flexben formula for your profile is not available yet, please contact HR');
      }
      if (sel.medical && formula.medical_amount <= 0) throw conflict('Medical is not available for your profile');
      if (sel.termlife && formula.termlife_amount <= 0) throw conflict('Termlife is not available for your profile');
      const a = R.registrationAmounts(sel, perDay, formula);
      const stamp = nowIso();
      const res = run(db,
        `INSERT INTO registration (period_id, period_year, batch, person_number, is_leave, is_long_leave, is_medical, is_termlife,
           days_leave, days_long_leave, amount_leave, amount_long_leave, amount_medical, amount_termlife, total_amount,
           status, registered_on, registered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
        period.id, year, period.batch, personNumber, +sel.leave, +sel.longLeave, +sel.medical, +sel.termlife,
        sel.daysLeave, sel.daysLongLeave, a.amountLeave, a.amountLongLeave, a.amountMedical, a.amountTermlife,
        a.total, now, stamp);
      run(db,
        `INSERT INTO entitlement (person_number, registration_id, period_year, batch, annual_leave, special_reward, medical, termlife, total, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        personNumber, res.lastInsertRowid, year, period.batch, a.amountLeave, a.amountLongLeave, a.amountMedical,
        a.amountTermlife, a.total, stamp);
      return toRegistration(one(db, 'SELECT * FROM registration WHERE id = ?', res.lastInsertRowid));
    });
  }

  function checkAnnualLimit(p, period, days, now, year) {
    if (!period.limit_enabled) return;
    const limit = annualLimitFor(db, p, now);
    if (limit === null) throw conflict(`The leave limit for grade ${p.grade} has not been set, please contact HR`);
    const used = leaveUsed(p.person_number, year);
    if (days + used > limit) {
      throw conflict(`Annual Leave exceeds the limit (limit ${limit} days, ${used} days already used)`);
    }
  }

  function checkSpecial(p, days, now) {
    if (!R.inSpecialWindow(p.worker_status, p.grade, p.hire_date, now)) {
      throw conflict('You are not eligible to register Special Reward Leave');
    }
    const remaining = R.specialRemaining(specialUsed(p));
    if (days > remaining) throw conflict(`Special Reward Leave exceeds the remaining quota (${remaining} days)`);
  }

  function listRegistrations(personNumber) {
    requireProfile(personNumber);
    return all(db, 'SELECT * FROM registration WHERE person_number = ? ORDER BY registered_at DESC, id DESC', personNumber).map(toRegistration);
  }

  function cancelRegistration(personNumber, id) {
    requireProfile(personNumber);
    return inTransaction(db, () => {
      const r = one(db, 'SELECT * FROM registration WHERE id = ?', Number(id));
      if (!r) throw notFound('Registration not found');
      if (r.person_number !== personNumber) throw forbidden('This registration does not belong to you');
      if (r.status !== R.REGISTRATION_ACTIVE) throw conflict('This registration has already been cancelled');
      const t = totals(personNumber, r.period_year);
      if (t.entitlement - r.total_amount < t.used) {
        throw conflict('The limit from this registration has already been used by reimbursements. Cancel the related reimbursements first');
      }
      run(db, "UPDATE registration SET status = 'CANCELLED', cancelled_at = ? WHERE id = ?", nowIso(), r.id);
      run(db, 'DELETE FROM entitlement WHERE registration_id = ?', r.id);
      return toRegistration(one(db, 'SELECT * FROM registration WHERE id = ?', r.id));
    });
  }

  function toRegistration(r) {
    const t = totals(r.person_number, r.period_year);
    return {
      id: r.id, periodYear: r.period_year, batch: r.batch,
      leave: Boolean(r.is_leave), longLeave: Boolean(r.is_long_leave),
      medical: Boolean(r.is_medical), termlife: Boolean(r.is_termlife),
      daysLeave: r.days_leave, daysLongLeave: r.days_long_leave,
      amountLeave: r.amount_leave, amountLongLeave: r.amount_long_leave,
      amountMedical: r.amount_medical, amountTermlife: r.amount_termlife, total: r.total_amount,
      status: r.status, statusLabel: REGISTRATION_LABEL[r.status] || r.status,
      registeredAt: r.registered_at, cancelledAt: r.cancelled_at,
      canCancel: r.status === R.REGISTRATION_ACTIVE && t.entitlement - r.total_amount >= t.used,
    };
  }

  // ── Reimbursement ─────────────────────────────────────────────

  const purposes = () => all(db, 'SELECT * FROM purpose WHERE active = 1 ORDER BY sort_order, code')
    .map((x) => ({ code: x.code, purpose: x.purpose, needsPhone: Boolean(x.needs_phone), needsFile: Boolean(x.needs_file) }));

  function reimbContext(personNumber) {
    requireProfile(personNumber);
    const period = activePeriod(db);
    let blocked = null;
    if (!period) blocked = 'There is no active Flexben period';
    else if (!period.reimbursement_open) blocked = 'Flexben reimbursements are currently closed';
    const year = period ? yearOf(period.start_date) : yearOf(today());
    const registered = isRegistered(personNumber, year);
    if (blocked === null && !registered) blocked = REGISTER_FIRST;
    const t = totals(personNumber, year);
    return {
      period: periodResponse(period), canSubmit: blocked === null, blockedReason: blocked, registered,
      balance: t.balance, entitlement: t.entitlement, used: t.used,
      purposes: purposes(), maxFileBytes: config.maxFileBytes, maxFiles: config.maxFiles,
    };
  }

  function validateFiles(files) {
    if (files.length > config.maxFiles) throw badRequest(`A maximum of ${config.maxFiles} attachments is allowed`);
    for (const f of files) {
      const name = cleanName(f.originalname);
      if (!name.toLowerCase().endsWith('.pdf')) throw badRequest(`Attachments must be PDF files: ${name}`);
      if (f.size > config.maxFileBytes) {
        throw badRequest(`Attachment size must not exceed ${Math.floor(config.maxFileBytes / (1024 * 1024))} MB: ${name}`);
      }
      if (!R.isPdf(f.buffer)) throw badRequest(`The file content is not a valid PDF: ${name}`);
    }
  }

  function submitReimb(personNumber, body, filesInput = []) {
    const p = requireProfile(personNumber);
    const period = activePeriod(db);
    if (!period) throw conflict('There is no active Flexben period');
    if (!period.reimbursement_open) throw conflict('Flexben reimbursements are currently closed');
    if (!isRegistered(personNumber, yearOf(period.start_date))) throw conflict(REGISTER_FIRST);
    const data = body || {};
    const purpose = one(db, 'SELECT * FROM purpose WHERE code = ? AND active = 1', String(data.purposeCode || ''));
    if (!purpose) throw badRequest('Invalid reimbursement purpose');
    const number = R.validateReimbNumber(purpose, data.invoiceOrPhoneNo);
    const amount = R.validateAmount(data.amount);
    const files = (filesInput || []).filter((f) => f && f.size > 0);
    if (purpose.needs_file && files.length === 0) throw badRequest('Attach the invoice file (PDF)');
    if (purpose.needs_phone && files.length > 0) throw badRequest('A Gift Card reimbursement only needs a phone number, without attachments');
    validateFiles(files);
    const year = yearOf(period.start_date);
    const written = [];
    try {
      return inTransaction(db, () => {
        if (!purpose.needs_phone) {
          const dup = one(db, "SELECT 1 AS x FROM reimbursement WHERE lower(invoice_or_phone_no) = lower(?) AND status = 'RECORDED' AND purpose_code IN (SELECT code FROM purpose WHERE needs_phone = 0) LIMIT 1", number);
          if (dup) throw conflict('This invoice number has already been used in another reimbursement');
        }
        const available = totals(personNumber, year).balance;
        if (amount > available) {
          throw conflict(`Insufficient Flexben balance (remaining Rp ${available.toLocaleString('en-US')})`);
        }
        const res = run(db,
          `INSERT INTO reimbursement (period_id, period_year, person_number, purpose_code, purpose, invoice_or_phone_no,
             amount, balance_after, status, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RECORDED', ?)`,
          period.id, year, p.person_number, purpose.code, purpose.purpose, number, amount, available - amount, nowIso());
        const id = Number(res.lastInsertRowid);
        storeFiles(id, files, written);
        return toReimb(one(db, 'SELECT * FROM reimbursement WHERE id = ?', id), true);
      });
    } catch (err) {
      for (const f of written) fs.rmSync(f, { force: true });
      throw err;
    }
  }

  function storeFiles(reimbId, files, written) {
    if (files.length === 0) return;
    const dir = path.join(config.uploadDir, String(reimbId));
    fs.mkdirSync(dir, { recursive: true });
    for (const f of files) {
      const stored = `${reimbId}/${crypto.randomUUID()}.pdf`;
      const target = path.join(config.uploadDir, stored);
      fs.writeFileSync(target, f.buffer);
      written.push(target);
      run(db, 'INSERT INTO reimb_file (reimbursement_id, stored_name, original_name, size_bytes) VALUES (?, ?, ?, ?)',
        reimbId, stored, cleanName(f.originalname), f.size);
    }
  }

  function listReimbs(personNumber, query = {}) {
    requireProfile(personNumber);
    const where = ['person_number = ?'];
    const params = [personNumber];
    const year = Number(query.year);
    if (Number.isInteger(year) && year > 0) { where.push('period_year = ?'); params.push(year); }
    if (query.status === R.REIMB_RECORDED || query.status === R.REIMB_CANCELLED) { where.push('status = ?'); params.push(query.status); }
    const q = String(query.q || '').trim().toLowerCase();
    if (q) {
      where.push("(lower(purpose) LIKE ? ESCAPE '\\' OR lower(invoice_or_phone_no) LIKE ? ESCAPE '\\')");
      const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      params.push(like, like);
    }
    return all(db, `SELECT * FROM reimbursement WHERE ${where.join(' AND ')} ORDER BY submitted_at DESC, id DESC`, ...params).map((r) => toReimb(r));
  }

  function ownReimb(personNumber, id) {
    const r = one(db, 'SELECT * FROM reimbursement WHERE id = ?', Number(id));
    if (!r) throw notFound('Reimbursement not found');
    if (r.person_number !== personNumber) throw forbidden('This reimbursement does not belong to you');
    return r;
  }

  function reimbDetail(personNumber, id) {
    requireProfile(personNumber);
    return toReimb(ownReimb(personNumber, id), true);
  }

  function cancelReimb(personNumber, id) {
    requireProfile(personNumber);
    return inTransaction(db, () => {
      const r = ownReimb(personNumber, id);
      if (r.status !== R.REIMB_RECORDED) throw conflict('This reimbursement has already been cancelled');
      const period = one(db, 'SELECT * FROM period WHERE id = ?', r.period_id);
      if (!period || !period.reimbursement_open) {
        throw conflict('The reimbursement period is closed, cancellation is not possible');
      }
      run(db, "UPDATE reimbursement SET status = 'CANCELLED', cancelled_at = ? WHERE id = ?", nowIso(), r.id);
      return toReimb(one(db, 'SELECT * FROM reimbursement WHERE id = ?', r.id), true);
    });
  }

  function reimbFile(personNumber, id, fileId) {
    requireProfile(personNumber);
    ownReimb(personNumber, id);
    const f = one(db, 'SELECT * FROM reimb_file WHERE id = ? AND reimbursement_id = ?', Number(fileId), Number(id));
    if (!f) throw notFound('Attachment not found');
    const full = path.resolve(config.uploadDir, f.stored_name);
    if (!full.startsWith(path.resolve(config.uploadDir) + path.sep) || !fs.existsSync(full)) {
      throw notFound('The attachment file was not found on the server');
    }
    return { path: full, originalName: f.original_name };
  }

  function toReimb(r, withFiles = false) {
    const files = all(db, 'SELECT id, original_name, size_bytes FROM reimb_file WHERE reimbursement_id = ? ORDER BY id', r.id)
      .map((f) => ({ id: f.id, originalName: f.original_name, sizeBytes: f.size_bytes }));
    const out = {
      id: r.id, periodYear: r.period_year, purposeCode: r.purpose_code, purpose: r.purpose,
      invoiceOrPhoneNo: r.invoice_or_phone_no, amount: r.amount, balanceAfter: r.balance_after,
      status: r.status, statusLabel: REIMB_LABEL[r.status] || r.status,
      submittedAt: r.submitted_at, cancelledAt: r.cancelled_at, notes: r.notes,
      fileCount: files.length,
    };
    if (withFiles) out.files = files;
    return out;
  }

  // ── Rules, chatbot, demo ──────────────────────────────────

  function rules() {
    const now = today();
    const grades = all(db, 'SELECT v.grade, v.amount, l.max_under_5y, l.max_over_5y FROM leave_value v LEFT JOIN leave_limit l ON l.grade = v.grade ORDER BY v.grade')
      .map((g) => ({
        grade: g.grade, valuePerDay: g.amount, maxUnder5y: R.capAnnual(g.max_under_5y), maxOver5y: R.capAnnual(g.max_over_5y),
        maxLongService: R.capAnnual(R.longServiceLimit(g.grade)),
      }));
    return {
      today: now,
      period: periodResponse(activePeriod(db)),
      benefits: [
        { key: 'annualLeave', title: 'Annual Leave', text: `Annual leave converted into Flexben value: number of days multiplied by the per-day value for your grade. At most ${R.ANNUAL_MAX_DAYS} days can be exchanged.` },
        { key: 'specialReward', title: 'Special Reward Leave', text: `Only for FTE employees in grade ${R.SPECIAL_MIN_GRADE} to ${R.MAX_GRADE} with 5 to 8 years of service, up to ${R.SPECIAL_MAX_DAYS} days.` },
        { key: 'medical', title: 'Medical', text: 'Medical Flexben value based on your profile (grade, marital status, spouse and child coverage).' },
        { key: 'termlife', title: 'Termlife', text: 'Termlife Flexben value (Flexlife PA) based on your profile.' },
      ],
      rules: [
        'A benefit registration can be made once per month while the registration period is open.',
        'Flexben limit = the total of the benefits you selected, minus the reimbursements already recorded.',
        'A reimbursement is recorded immediately and reduces your Flexben balance; it cannot exceed the remaining balance.',
        'Gift Card reimbursements only need a mobile phone number.',
        'Personal Expenditure, Family, Holiday Trip and Electronic reimbursements need the invoice number and the invoice file (PDF).',
        'An invoice number cannot be reused on another reimbursement that is still recorded.',
      ],
      grades,
      purposes: purposes(),
    };
  }

  function chatbotInfo() {
    const r = rules();
    const period = r.period;
    const lines = [];
    if (period) {
      lines.push(`Active Flexben period: batch ${period.batch} (${period.startDate} to ${period.endDate}).`);
      lines.push(`Benefit registration: ${period.registrationOpen ? 'open' : 'closed'}. Reimbursements: ${period.reimbursementOpen ? 'open' : 'closed'}.`);
    } else {
      lines.push('There is currently no active Flexben period.');
    }
    return {
      title: 'Flexben',
      period,
      benefits: r.benefits.map((b) => b.title),
      rules: r.rules,
      link: `${config.publicUrl}/`,
      message: [...lines, ...r.rules, `Open Flexben at: ${config.publicUrl}/`].join('\n'),
    };
  }

  const demoUsers = () => all(db, 'SELECT person_number, full_name, department, grade FROM profile WHERE active = 1 ORDER BY person_number')
    .map((u) => ({ personNumber: u.person_number, fullName: u.full_name, department: u.department, grade: u.grade }));

  return {
    me, summary, registrationContext, submitRegistration, listRegistrations, cancelRegistration,
    reimbContext, submitReimb, listReimbs, reimbDetail, cancelReimb, reimbFile,
    rules, chatbotInfo, demoUsers, profileExists: (pn) => Boolean(getProfile(db, pn)),
    leaveLimitRow: (grade) => leaveLimitRow(db, grade),
  };
}
