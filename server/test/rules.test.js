import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addYears, monthOf, todayJakarta, yearOf } from '../src/dates.js';
import * as R from '../src/rules.js';

describe('dates', () => {
  it('menambah tahun dan menjepit 29 Februari', () => {
    assert.equal(addYears('2024-02-29', 1), '2025-02-28');
    assert.equal(addYears('2024-02-29', 4), '2028-02-29');
    assert.equal(addYears('2026-11-30', -6), '2020-11-30');
  });
  it('hari ini mengikuti zona Jakarta', () => {
    assert.equal(todayJakarta(new Date('2026-11-29T18:00:00Z')), '2026-11-30');
    assert.equal(todayJakarta(new Date('2026-11-30T16:59:00Z')), '2026-11-30');
  });
  it('tahun dan bulan dari ISO', () => {
    assert.equal(yearOf('2026-11-30'), 2026);
    assert.equal(monthOf('2026-11-30'), '2026-11');
  });
});

describe('rules: cuti dan special reward', () => {
  it('key menyeragamkan teks', () => {
    assert.equal(R.key('  non   sales '), 'NON SALES');
    assert.equal(R.key(null), '');
  });
  it('masa kerja 10 tahun memakai batas tetap per grade', () => {
    assert.equal(R.isLongService('2016-11-30', '2026-11-30'), true);
    assert.equal(R.isLongService('2016-12-01', '2026-11-30'), false);
    assert.equal(R.longServiceLimit(12), 14);
    assert.equal(R.longServiceLimit(8), 12);
    assert.equal(R.longServiceLimit(3), 10);
    assert.equal(R.longServiceLimit(1), 8);
    assert.equal(R.longServiceLimit(0), null);
  });
  it('batas cuti tahunan: di bawah/atas 5 tahun dan tanpa aturan', () => {
    const row = { max_under_5y: 10, max_over_5y: 12 };
    assert.equal(R.annualLimit(5, '2024-01-01', '2026-11-30', row), 6);
    assert.equal(R.annualLimit(5, '2021-01-01', '2026-11-30', row), 6);
    assert.equal(R.annualLimit(5, '2010-01-01', '2026-11-30', row), 6);
    assert.equal(R.annualLimit(1, '2024-01-01', '2026-11-30', { max_under_5y: 4, max_over_5y: 5 }), 4);
    assert.equal(R.annualLimit(5, '2024-01-01', '2026-11-30', null), null);
    assert.equal(R.capAnnual(14), 6);
    assert.equal(R.capAnnual(null), null);
  });
  it('special reward hanya FTE, 5 sampai 8 tahun, grade 2 sampai 12', () => {
    const today = '2026-11-30';
    assert.equal(R.inSpecialWindow('fte', 5, '2020-11-30', today), true);
    assert.equal(R.inSpecialWindow('FTE', 5, '2018-11-30', today), true);
    assert.equal(R.inSpecialWindow('FTE', 5, '2018-11-29', today), false);
    assert.equal(R.inSpecialWindow('FTE', 5, '2021-12-01', today), false);
    assert.equal(R.inSpecialWindow('PKWT', 5, '2020-11-30', today), false);
    assert.equal(R.inSpecialWindow('FTE', 1, '2020-11-30', today), false);
    assert.equal(R.inSpecialWindow('FTE', 13, '2020-11-30', today), false);
    assert.equal(R.inSpecialWindow('FTE', 5, null, today), false);
  });
  it('sisa kuota special tidak negatif', () => {
    assert.equal(R.specialRemaining(3), 9);
    assert.equal(R.specialRemaining(20), 0);
  });
});

describe('rules: uang', () => {
  it('daysAmount dan balance', () => {
    assert.equal(R.daysAmount(5, 575000), 2875000);
    assert.equal(R.daysAmount(0, 575000), 0);
    assert.equal(R.daysAmount(3, null), 0);
    assert.equal(R.balance(100, 30), 70);
    assert.equal(R.balance(100, 130), 0);
    assert.equal(R.balance(null, null), 0);
  });
  it('registrationAmounts menjumlah semua benefit terpilih', () => {
    const sel = { leave: true, daysLeave: 2, longLeave: true, daysLongLeave: 1, medical: true, termlife: false };
    const a = R.registrationAmounts(sel, 500, { medical_amount: 1000, termlife_amount: 700 });
    assert.deepEqual(a, { amountLeave: 1000, amountLongLeave: 500, amountMedical: 1000, amountTermlife: 0, total: 2500 });
  });
  it('latestFormula mengambil id terbesar', () => {
    assert.equal(R.latestFormula([{ id: 1 }, { id: 9 }, { id: 4 }]).id, 9);
    assert.equal(R.latestFormula([]), null);
  });
});

describe('rules: validasi input', () => {
  it('toPositiveInt hanya menerima bilangan bulat positif', () => {
    assert.equal(R.toPositiveInt('5'), 5);
    assert.equal(R.toPositiveInt(5), 5);
    for (const bad of [0, -1, 1.5, 'abc', '', null, undefined, NaN]) assert.equal(R.toPositiveInt(bad), null);
  });
  it('validateSelection', () => {
    assert.throws(() => R.validateSelection({}), /at least one/);
    assert.throws(() => R.validateSelection({ leave: true, daysLeave: 0 }), /Annual Leave/);
    assert.throws(() => R.validateSelection({ longLeave: true, daysLongLeave: 'x' }), /Special Reward/);
    assert.throws(() => R.validateSelection({ leave: true, daysLeave: 999 }), /Annual Leave/);
    const ok = R.validateSelection({ leave: true, daysLeave: '3', medical: true });
    assert.deepEqual(ok, { leave: true, longLeave: false, medical: true, termlife: false, daysLeave: 3, daysLongLeave: 0 });
  });
  it('validateReimbNumber: invoice dan nomor HP', () => {
    const invoice = { needs_phone: 0 };
    const phone = { needs_phone: 1 };
    assert.equal(R.validateReimbNumber(invoice, '  INV-1 '), 'INV-1');
    assert.throws(() => R.validateReimbNumber(invoice, ''), /Invoice number is required/);
    assert.throws(() => R.validateReimbNumber(phone, ''), /Phone number is required/);
    assert.throws(() => R.validateReimbNumber(phone, '12ab'), /Invalid phone/);
    assert.equal(R.validateReimbNumber(phone, '+628123456789'), '+628123456789');
    assert.throws(() => R.validateReimbNumber(invoice, 'x'.repeat(101)), /must not exceed/);
  });
  it('validateAmount', () => {
    assert.equal(R.validateAmount('150000'), 150000);
    assert.throws(() => R.validateAmount('1.5'), /whole/);
    assert.throws(() => R.validateAmount(0), /whole/);
    assert.throws(() => R.validateAmount(2_000_000_000), /too large/);
  });
  it('isPdf memeriksa magic bytes', () => {
    assert.equal(R.isPdf(Buffer.from('%PDF-1.7 abc')), true);
    assert.equal(R.isPdf(Buffer.from('<html>')), false);
    assert.equal(R.isPdf('%PDF-1.7'), false);
  });
});
