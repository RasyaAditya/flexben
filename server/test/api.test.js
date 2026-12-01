import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { openDb, syncPurposes } from '../src/db.js';
import { pdfBlob, reimbForm, startApp } from './helpers.js';

let t;
before(async () => { t = await startApp(); });
after(async () => { await t.close(); });

const reimb = (token, data, files) => t.call('POST', '/api/reimbursements', { token, form: reimbForm(data, files) });

describe('akses dan token', () => {
  it('endpoint perlu sesi menolak tanpa token', async () => {
    const r = await t.call('GET', '/api/summary');
    assert.equal(r.status, 401);
    assert.match(r.data.error.message, /Invalid session/);
  });
  it('health dan info chatbot terbuka tanpa data pribadi', async () => {
    assert.equal((await t.call('GET', '/api/health')).data.status, 'UP');
    const info = (await t.call('GET', '/api/chatbot/flexben-info')).data;
    assert.equal(info.period.batch, 1);
    assert.match(info.message, /Active Flexben period/);
    assert.match(info.link, /^http/);
    assert.ok(!JSON.stringify(info).includes('100001'));
  });
  it('chatbot minta link personal: butuh API key, lalu ditukar jadi sesi', async () => {
    assert.equal((await t.call('POST', '/api/chatbot/link', { body: { personNumber: '100001' } })).status, 401);
    const bad = await t.call('POST', '/api/chatbot/link', { body: { personNumber: '999' } });
    assert.equal(bad.status, 401);
    const res = await fetch(`${t.base}/api/chatbot/link`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': t.config.chatbotApiKey },
      body: JSON.stringify({ personNumber: '100001' }),
    });
    assert.equal(res.status, 200);
    const { url } = await res.json();
    const token = new URL(url).searchParams.get('token');
    const ex = await t.call('POST', '/api/auth/exchange', { body: { token } });
    assert.equal(ex.status, 200);
    const me = await t.call('GET', '/api/me', { token: ex.data.sessionToken });
    assert.equal(me.data.fullName, 'Andi Pratama');
    // token link tidak boleh dipakai sebagai sesi, dan sebaliknya
    assert.equal((await t.call('GET', '/api/me', { token })).status, 401);
    assert.equal((await t.call('POST', '/api/auth/exchange', { body: { token: ex.data.sessionToken } })).status, 401);
  });
  it('API key salah ditolak dan karyawan tak dikenal 404', async () => {
    const wrong = await fetch(`${t.base}/api/chatbot/link`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': 'salah' }, body: '{"personNumber":"100001"}',
    });
    assert.equal(wrong.status, 401);
    const unknown = await fetch(`${t.base}/api/chatbot/link`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': t.config.chatbotApiKey }, body: '{"personNumber":"nope"}',
    });
    assert.equal(unknown.status, 404);
  });
  it('login demo menolak karyawan tak dikenal dan 404 saat demo mati', async () => {
    assert.equal((await t.call('POST', '/api/demo/login', { body: { personNumber: 'x' } })).status, 404);
    const off = await startApp({ demoMode: false });
    try {
      assert.equal((await off.call('GET', '/api/demo/users')).status, 404);
      assert.equal((await off.call('POST', '/api/demo/login', { body: { personNumber: '100001' } })).status, 404);
    } finally { await off.close(); }
  });
  it('JSON rusak dan endpoint tak dikenal ditangani rapi', async () => {
    const res = await fetch(`${t.base}/api/demo/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{rusak' });
    assert.equal(res.status, 400);
    assert.equal((await t.call('GET', '/api/tidak-ada', { token: await t.login('100001') })).status, 404);
  });
});

describe('limit dan saldo', () => {
  it('ringkasan Andi sesuai data dummy', async () => {
    const token = await t.login('100001');
    const s = (await t.call('GET', '/api/summary', { token })).data;
    assert.equal(s.year, 2026);
    assert.deepEqual(s.years, [2026, 2025]);
    assert.equal(s.entitlement, 12_550_000);
    assert.equal(s.used, 6_700_000);
    assert.equal(s.balance, 5_850_000);
    assert.equal(s.usedPercent, 53);
    assert.equal(s.reimbursementCount, 4);
    assert.equal(s.rows.length, 1);
    assert.equal(s.recent.length, 5);
  });
  it('tahun lain bisa dipilih, tahun tak dikenal kembali ke tahun aktif', async () => {
    const token = await t.login('100001');
    assert.equal((await t.call('GET', '/api/summary?year=2025', { token })).data.used, 4_250_000);
    assert.equal((await t.call('GET', '/api/summary?year=1999', { token })).data.year, 2026);
    assert.equal((await t.call('GET', '/api/summary?year=abc', { token })).data.year, 2026);
  });
  it('karyawan tanpa registration punya limit 0 dan tidak error', async () => {
    const s = (await t.call('GET', '/api/summary', { token: await t.login('100003') })).data;
    assert.equal(s.entitlement, 0);
    assert.equal(s.balance, 0);
    assert.equal(s.usedPercent, 0);
    assert.deepEqual(s.recent, []);
  });
  it('seluruh data dummy konsisten: terpakai tidak pernah melebihi limit', async () => {
    const rows = t.db.prepare(`
      SELECT e.person_number, e.period_year, SUM(e.total) AS ent,
        (SELECT COALESCE(SUM(r.amount), 0) FROM reimbursement r WHERE r.person_number = e.person_number
           AND r.period_year = e.period_year AND r.status = 'RECORDED') AS used
      FROM entitlement e GROUP BY e.person_number, e.period_year`).all();
    assert.ok(rows.length >= 6);
    for (const r of rows) assert.ok(r.used <= r.ent, `${r.person_number}/${r.period_year}`);
  });
});

describe('riwayat reimbursement', () => {
  it('daftar terurut terbaru dan bisa difilter', async () => {
    const token = await t.login('100001');
    const all = (await t.call('GET', '/api/reimbursements?year=2026', { token })).data;
    assert.equal(all.length, 5);
    assert.ok(all[0].submittedAt >= all[1].submittedAt);
    const cancelled = (await t.call('GET', '/api/reimbursements?year=2026&status=CANCELLED', { token })).data;
    assert.equal(cancelled.length, 1);
    assert.equal(cancelled[0].statusLabel, 'Cancelled');
    const q = (await t.call('GET', '/api/reimbursements?q=gym', { token })).data;
    assert.ok(q.length >= 1 && q.every((x) => /gym/i.test(x.purpose + x.invoiceOrPhoneNo)));
    assert.equal((await t.call('GET', '/api/reimbursements?q=%25', { token })).data.length, 0);
  });
  it('detail milik sendiri tampil, milik orang lain 403, tidak ada 404', async () => {
    const andi = await t.login('100001');
    const id = (await t.call('GET', '/api/reimbursements', { token: andi })).data[0].id;
    assert.equal((await t.call('GET', `/api/reimbursements/${id}`, { token: andi })).status, 200);
    assert.equal((await t.call('GET', `/api/reimbursements/${id}`, { token: await t.login('100002') })).status, 403);
    assert.equal((await t.call('GET', '/api/reimbursements/99999', { token: andi })).status, 404);
  });
});

describe('ajukan reimbursement (tanpa approval)', () => {
  it('langsung tercatat dan mengurangi sisa limit, lalu bisa dibatalkan', async () => {
    const token = await t.login('100001');
    const before = (await t.call('GET', '/api/summary', { token })).data.balance;
    const r = await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'GYM-BARU-1', amount: 500_000 });
    assert.equal(r.status, 201);
    assert.equal(r.data.status, 'RECORDED');
    assert.equal(r.data.balanceAfter, before - 500_000);
    assert.equal((await t.call('GET', '/api/summary', { token })).data.balance, before - 500_000);
    const cancel = await t.call('POST', `/api/reimbursements/${r.data.id}/cancel`, { token });
    assert.equal(cancel.data.status, 'CANCELLED');
    assert.equal((await t.call('GET', '/api/summary', { token })).data.balance, before);
    assert.equal((await t.call('POST', `/api/reimbursements/${r.data.id}/cancel`, { token })).status, 409);
    // nomor invoice dari reimbursement yang dibatalkan boleh dipakai lagi
    assert.equal((await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'GYM-BARU-1', amount: 100_000 })).status, 201);
  });
  it('menolak melebihi sisa limit, invoice ganda, dan input tidak valid', async () => {
    const token = await t.login('100001');
    const over = await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'BESAR-1', amount: 99_000_000 });
    assert.equal(over.status, 409);
    assert.match(over.data.error.message, /Insufficient Flexben balance/);
    const dup = await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'inv-mcu-1022', amount: 1000 });
    assert.equal(dup.status, 409);
    assert.match(dup.data.error.message, /already been used/);
    for (const [data, msg] of [
      [{ purposeCode: 'XXX', invoiceOrPhoneNo: 'A', amount: 1000 }, /Invalid reimbursement purpose/],
      [{ purposeCode: 'PEX', invoiceOrPhoneNo: '', amount: 1000 }, /Invoice number is required/],
      [{ purposeCode: 'GFT', invoiceOrPhoneNo: 'abc', amount: 1000 }, /Invalid phone/],
      [{ purposeCode: 'PEX', invoiceOrPhoneNo: 'Z-1', amount: -5 }, /whole rupiah/],
      [{ purposeCode: 'PEX', invoiceOrPhoneNo: 'Z-2', amount: '12.5' }, /whole rupiah/],
    ]) {
      const r = await reimbNew(token, data);
      assert.equal(r.status, 400);
      assert.match(r.data.error.message, msg);
    }
    assert.equal((await t.call('POST', '/api/reimbursements', { token, form: (() => { const f = new FormData(); f.set('data', '{rusak'); return f; })() })).status, 400);
  });
  it('nomor HP boleh sama karena bukan invoice', async () => {
    const token = await t.login('100002');
    assert.equal((await reimbNew(token, { purposeCode: 'GFT', invoiceOrPhoneNo: '081234567802', amount: 100_000 })).status, 201);
  });
  it('lampiran PDF disimpan, bisa diunduh pemilik, ditolak bila bukan PDF', async () => {
    const token = await t.login('100005');
    const ok = await reimbNew(token, { purposeCode: 'ELC', invoiceOrPhoneNo: 'PDF-OK-1', amount: 100_000 }, [{ blob: pdfBlob('a'), name: 'bukti belanja.pdf' }]);
    assert.equal(ok.status, 201);
    assert.equal(ok.data.files.length, 1);
    assert.equal(ok.data.files[0].originalName, 'bukti belanja.pdf');
    const file = await t.call('GET', `/api/reimbursements/${ok.data.id}/files/${ok.data.files[0].id}`, { token });
    assert.equal(file.status, 200);
    assert.match(file.data.toString(), /^%PDF-/);
    assert.equal((await t.call('GET', `/api/reimbursements/${ok.data.id}/files/${ok.data.files[0].id}`, { token: await t.login('100001') })).status, 403);
    assert.equal((await t.call('GET', `/api/reimbursements/${ok.data.id}/files/999`, { token })).status, 404);
    const txt = await reimbNew(token, { purposeCode: 'ELC', invoiceOrPhoneNo: 'PDF-BAD-1', amount: 1000 }, [{ blob: new Blob(['halo']), name: 'a.txt' }]);
    assert.equal(txt.status, 400);
    const fake = await reimbNew(token, { purposeCode: 'ELC', invoiceOrPhoneNo: 'PDF-BAD-2', amount: 1000 }, [{ blob: new Blob(['<html>']), name: 'a.pdf' }]);
    assert.equal(fake.status, 400);
    assert.match(fake.data.error.message, /not a valid PDF/);
    const many = Array.from({ length: 6 }, (_, i) => ({ blob: pdfBlob(String(i)), name: `f${i}.pdf` }));
    assert.equal((await reimbNew(token, { purposeCode: 'ELC', invoiceOrPhoneNo: 'PDF-BAD-3', amount: 1000 }, many)).status, 400);
    // yang gagal tidak meninggalkan catatan
    assert.equal(t.db.prepare("SELECT COUNT(*) AS n FROM reimbursement WHERE invoice_or_phone_no LIKE 'PDF-BAD-%'").get().n, 0);
  });
  it('file terlalu besar ditolak dengan pesan jelas', async () => {
    const small = await startApp({ maxFileBytes: 1024 });
    try {
      const token = await small.login('100005');
      const big = new Blob([Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(4096)])]);
      const r = await small.call('POST', '/api/reimbursements', { token, form: reimbForm({ purposeCode: 'ELC', invoiceOrPhoneNo: 'BIG-1', amount: 1000 }, [{ blob: big, name: 'big.pdf' }]) });
      assert.equal(r.status, 400);
      assert.match(r.data.error.message, /Attachment size must not exceed/);
    } finally { await small.close(); }
  });
  it('ditolak saat periode reimbursement ditutup, termasuk pembatalan', async () => {
    const token = await t.login('100004');
    const ok = await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'TUTUP-1', amount: 100_000 });
    assert.equal(ok.status, 201);
    t.db.exec('UPDATE period SET reimbursement_open = 0 WHERE active = 1');
    try {
      const ctx = (await t.call('GET', '/api/reimbursements/context', { token })).data;
      assert.equal(ctx.canSubmit, false);
      assert.match(ctx.blockedReason, /closed/);
      assert.equal((await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'TUTUP-2', amount: 1 })).status, 409);
      const cancel = await t.call('POST', `/api/reimbursements/${ok.data.id}/cancel`, { token });
      assert.equal(cancel.status, 409);
    } finally { t.db.exec('UPDATE period SET reimbursement_open = 1 WHERE active = 1'); }
  });
  it('konteks form memuat saldo dan tujuan', async () => {
    const ctx = (await t.call('GET', '/api/reimbursements/context', { token: await t.login('100001') })).data;
    assert.equal(ctx.canSubmit, true);
    assert.equal(ctx.purposes.length, 5);
    assert.ok(ctx.purposes.find((p) => p.code === 'GFT').needsPhone);
    assert.equal(ctx.purposes.find((p) => p.code === 'GFT').needsFile, false);
    for (const code of ['PEX', 'FAM', 'HOL', 'ELC']) {
      const p = ctx.purposes.find((x) => x.code === code);
      assert.equal(p.needsPhone, false);
      assert.equal(p.needsFile, true);
    }
    assert.deepEqual(ctx.purposes.map((p) => p.purpose), ['Gift Card', 'Personal Expenditure', 'Family', 'Holiday Trip', 'Electronic']);
    assert.equal(ctx.maxFiles, 5);
  });

  it('purposes with an invoice need the invoice file; Gift Card only needs a phone number', async () => {
    const token = await t.login('100001');
    for (const code of ['PEX', 'FAM', 'HOL', 'ELC']) {
      const r = await reimb(token, { purposeCode: code, invoiceOrPhoneNo: `NOFILE-${code}`, amount: 1000 }, []);
      assert.equal(r.status, 400, code);
      assert.match(r.data.error.message, /Attach the invoice file/);
    }
    const okFile = await reimb(token, { purposeCode: 'HOL', invoiceOrPhoneNo: 'HOL-FILE-1', amount: 1000 }, [{ blob: pdfBlob('hotel'), name: 'hotel.pdf' }]);
    assert.equal(okFile.status, 201);
    const gift = await reimb(token, { purposeCode: 'GFT', invoiceOrPhoneNo: '081234567899', amount: 1000 }, []);
    assert.equal(gift.status, 201);
    assert.equal(gift.data.files.length, 0);
    const giftWithFile = await reimb(token, { purposeCode: 'GFT', invoiceOrPhoneNo: '081234567898', amount: 1000 }, [{ blob: pdfBlob('x'), name: 'x.pdf' }]);
    assert.equal(giftWithFile.status, 400);
    assert.match(giftWithFile.data.error.message, /Gift Card/);
  });
});

describe('purpose migration for an existing database', () => {
  it('adds the new purposes, switches the old ones off and keeps history', () => {
    const db = openDb(':memory:');
    db.exec("INSERT INTO purpose (code, purpose, needs_phone, active, sort_order) VALUES ('GYM', 'Gym Membership', 0, 1, 1), ('PLS', 'Mobile Credit', 1, 1, 2)");
    syncPurposes(db);
    const rows = db.prepare('SELECT code, active, needs_file FROM purpose ORDER BY code').all();
    assert.equal(rows.find((r) => r.code === 'GYM').active, 0);
    assert.equal(rows.find((r) => r.code === 'PLS').active, 0);
    assert.equal(rows.find((r) => r.code === 'GFT').active, 1);
    assert.equal(rows.find((r) => r.code === 'ELC').needs_file, 1);
    assert.equal(rows.filter((r) => r.active === 1).length, 5);
    syncPurposes(db);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM purpose').get().n, 7);
    db.close();
  });
});

describe('benefit registration (no approval)', () => {
  it('adds to the limit immediately, once per month', async () => {
    const token = await t.login('100003');
    const ctx = (await t.call('GET', '/api/registrations/context', { token })).data;
    assert.equal(ctx.canRegister, true);
    assert.equal(ctx.specialEligible, false);
    const r = await t.call('POST', '/api/registrations', { token, body: { leave: true, daysLeave: 3, medical: true } });
    assert.equal(r.status, 201);
    // grade 3: 100k+3*150k=550k/day; medical single = 1.5M+750k
    assert.equal(r.data.amountLeave, 1_650_000);
    assert.equal(r.data.amountMedical, 2_250_000);
    assert.equal(r.data.total, 3_900_000);
    assert.equal((await t.call('GET', '/api/summary', { token })).data.entitlement, 3_900_000);
    const again = await t.call('POST', '/api/registrations', { token, body: { termlife: true } });
    assert.equal(again.status, 409);
    assert.match(again.data.error.message, /this month/);
    assert.equal((await t.call('GET', '/api/registrations/context', { token })).data.canRegister, false);
  });
  it('limit cuti tahunan dan special reward ditegakkan', async () => {
    const rizky = await t.login('100005'); // 10 hari terpakai, limit grade 10 di atas 5 tahun = 14
    const over = await t.call('POST', '/api/registrations', { token: rizky, body: { leave: true, daysLeave: 5 } });
    assert.equal(over.status, 409);
    assert.match(over.data.error.message, /exceeds the limit/);
    const siti = await t.login('100002'); // 11 tahun masa kerja: di luar jendela special
    const notEligible = await t.call('POST', '/api/registrations', { token: siti, body: { longLeave: true, daysLongLeave: 2 } });
    assert.equal(notEligible.status, 409);
    assert.match(notEligible.data.error.message, /not eligible/);
    const tooMuch = await t.call('POST', '/api/registrations', { token: rizky, body: { longLeave: true, daysLongLeave: 7 } });
    assert.equal(tooMuch.status, 409);
    assert.match(tooMuch.data.error.message, /remaining quota \(6 days\)/);
  });
  it('validasi pilihan, dan periode ditutup', async () => {
    const token = await t.login('100007');
    assert.equal((await t.call('POST', '/api/registrations', { token, body: {} })).status, 400);
    assert.equal((await t.call('POST', '/api/registrations', { token, body: { leave: true, daysLeave: 0 } })).status, 400);
    t.db.exec('UPDATE period SET registration_open = 0 WHERE active = 1');
    try {
      const r = await t.call('POST', '/api/registrations', { token, body: { medical: true } });
      assert.equal(r.status, 409);
      assert.match(r.data.error.message, /closed/);
    } finally { t.db.exec('UPDATE period SET registration_open = 1 WHERE active = 1'); }
  });
  it('Maya already registered this month so the form is blocked', async () => {
    const ctx = (await t.call('GET', '/api/registrations/context', { token: await t.login('100006') })).data;
    assert.equal(ctx.canRegister, false);
    assert.match(ctx.blockedReason, /this month/);
  });
  it('pembatalan registration: ditolak bila limitnya sudah terpakai, boleh bila belum', async () => {
    const andi = await t.login('100001');
    const list = (await t.call('GET', '/api/registrations', { token: andi })).data;
    const active = list.find((r) => r.status === 'ACTIVE' && r.periodYear === 2026);
    assert.equal(active.canCancel, false);
    const blocked = await t.call('POST', `/api/registrations/${active.id}/cancel`, { token: andi });
    assert.equal(blocked.status, 409);
    assert.match(blocked.data.error.message, /already been used/);
    const budi = await t.login('100003');
    const mine = (await t.call('GET', '/api/registrations', { token: budi })).data[0];
    assert.equal(mine.canCancel, true);
    const done = await t.call('POST', `/api/registrations/${mine.id}/cancel`, { token: budi });
    assert.equal(done.data.status, 'CANCELLED');
    assert.equal((await t.call('GET', '/api/summary', { token: budi })).data.entitlement, 0);
    assert.equal((await t.call('POST', `/api/registrations/${mine.id}/cancel`, { token: budi })).status, 409);
    assert.equal((await t.call('POST', `/api/registrations/${mine.id}/cancel`, { token: andi })).status, 403);
    // setelah dibatalkan, bulan ini bebas registration lagi
    assert.equal((await t.call('GET', '/api/registrations/context', { token: budi })).data.canRegister, true);
  });
});

describe('ketentuan', () => {
  it('memuat tabel grade, tujuan, dan periode', async () => {
    const r = (await t.call('GET', '/api/rules')).data;
    assert.equal(r.grades.length, 12);
    assert.equal(r.grades[4].valuePerDay, 850_000);
    assert.equal(r.purposes.length, 5);
    assert.equal(r.period.year, 2026);
    assert.ok(r.rules.length >= 4);
  });
});

// Every purpose except Gift Card needs an invoice PDF, so tests attach one unless they pass files explicitly.
function reimbNew(token, data, files) {
  const withFile = files === undefined && data.purposeCode !== 'GFT' ? [{ blob: pdfBlob('invoice'), name: 'invoice.pdf' }] : files;
  return reimb(token, data, withFile);
}

describe('default demo user (Dhanu Koentoro Djati)', () => {
  it('exposes the default demo employee and opens his data directly', async () => {
    const d = await t.call('GET', '/api/demo/default');
    assert.equal(d.status, 200);
    assert.equal(d.data.personNumber, '478992');
    const token = await t.login(d.data.personNumber);
    const me = (await t.call('GET', '/api/me', { token })).data;
    assert.equal(me.fullName, 'Dhanu Koentoro Djati');
    assert.equal(me.grade, 6);
    assert.equal(me.workerStatus, 'FTE');
    assert.equal(me.maritalLabel, 'K0 - Spouse Covered');
    assert.equal(me.period.startDate, '2026-04-01');
    assert.equal(me.period.endDate, '2027-03-31');
  });
  it('starts with no registration, no balance and no reimbursements', async () => {
    const token = await t.login('478992');
    const s = (await t.call('GET', '/api/summary', { token })).data;
    assert.equal(s.year, 2026);
    assert.equal(s.registered, false);
    assert.equal(s.rows.length, 0);
    assert.equal(s.entitlement, 0);
    assert.equal(s.balance, 0);
    assert.equal((await t.call('GET', '/api/reimbursements', { token })).data.length, 0);
    const ctx = (await t.call('GET', '/api/reimbursements/context', { token })).data;
    assert.equal(ctx.registered, false);
    assert.equal(ctx.canSubmit, false);
    assert.match(ctx.blockedReason, /Registration first/);
  });
  it('refuses a reimbursement before registering', async () => {
    const token = await t.login('478992');
    const r = await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'INV-FIRST-1', amount: 100000 });
    assert.equal(r.status, 409);
    assert.match(r.data.error.message, /Registration first/);
  });
  it('rejects exchanging more than 6 days of annual leave', async () => {
    const token = await t.login('478992');
    const r = await t.call('POST', '/api/registrations', { token, body: { leave: true, daysLeave: 7 } });
    assert.equal(r.status, 409);
    assert.match(r.data.error.message, /exceeds the limit \(limit 6 days/);
    const ctx = (await t.call('GET', '/api/registrations/context', { token })).data;
    assert.equal(ctx.annualLimit, 6);
  });
  it('gets the approved limits from the HRMS after registering, then can reimburse', async () => {
    const token = await t.login('478992');
    const reg = await t.call('POST', '/api/registrations', { token, body: { leave: true, daysLeave: 6, medical: true, termlife: true } });
    assert.equal(reg.status, 201);
    const s = (await t.call('GET', '/api/summary', { token })).data;
    assert.equal(s.registered, true);
    assert.equal(s.rows.length, 1);
    assert.equal(s.rows[0].annualLeave, 6_000_000);
    assert.equal(s.rows[0].specialReward, 0);
    assert.equal(s.rows[0].termlife, 781_875);
    assert.equal(s.rows[0].medical, 7_601_000);
    assert.equal(s.entitlement, 14_382_875);
    assert.equal(s.used, 0);
    assert.equal(s.balance, 14_382_875);
    const ok = await reimbNew(token, { purposeCode: 'PEX', invoiceOrPhoneNo: 'INV-DHANU-1', amount: 2_500_000 });
    assert.equal(ok.status, 201);
    assert.equal((await t.call('GET', '/api/summary', { token })).data.balance, 11_882_875);
  });
  it('is hidden when demo mode is off or the default employee does not exist', async () => {
    const off = await startApp({ demoMode: false });
    const none = await startApp({ defaultPersonNumber: '999999' });
    try {
      assert.equal((await off.call('GET', '/api/demo/default')).status, 404);
      assert.equal((await none.call('GET', '/api/demo/default')).status, 404);
    } finally { await off.close(); await none.close(); }
  });
});
