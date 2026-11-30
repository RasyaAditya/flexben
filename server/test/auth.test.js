import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createToken, verifyToken } from '../src/auth.js';

const SECRET = 'rahasia-test';
const now = 1_800_000_000_000;

describe('token', () => {
  it('token valid dibaca kembali', () => {
    const { token } = createToken(SECRET, { personNumber: '100001', typ: 'link', ttlSeconds: 60 }, now);
    const p = verifyToken(SECRET, token, 'link', now + 1000);
    assert.equal(p.pn, '100001');
  });
  it('menolak kedaluwarsa, salah tipe, salah secret, dan dirusak', () => {
    const { token } = createToken(SECRET, { personNumber: '100001', typ: 'link', ttlSeconds: 60 }, now);
    assert.throws(() => verifyToken(SECRET, token, 'link', now + 61_000), /expired/);
    assert.throws(() => verifyToken(SECRET, token, 'session', now), /Invalid session/);
    assert.throws(() => verifyToken('lain', token, 'link', now), /Invalid session/);
    const [body, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ pn: '999999', typ: 'link', exp: 9_999_999_999 })).toString('base64url');
    assert.throws(() => verifyToken(SECRET, `${forged}.${sig}`, 'link', now), /Invalid session/);
    assert.throws(() => verifyToken(SECRET, `${body}.`, 'link', now), /Invalid session/);
    for (const bad of [undefined, null, '', 'abc', 123, 'a'.repeat(3000)]) {
      assert.throws(() => verifyToken(SECRET, bad, 'link', now), /Invalid session/);
    }
  });
});
