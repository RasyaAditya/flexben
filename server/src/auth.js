import crypto from 'node:crypto';
import { unauthorized } from './errors.js';

const b64 = (buf) => Buffer.from(buf).toString('base64url');

function sign(secret, body) {
  return crypto.createHmac('sha256', secret).update(body).digest('base64url');
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Token bertanda tangan HMAC-SHA256: base64url(payload).signature.
 * typ 'link' dipakai di URL dari chatbot (umur pendek), typ 'session' dipakai aplikasi setelah masuk.
 */
export function createToken(secret, { personNumber, typ, ttlSeconds }, nowMs = Date.now()) {
  const payload = { pn: String(personNumber), typ, exp: Math.floor(nowMs / 1000) + ttlSeconds };
  const body = b64(JSON.stringify(payload));
  return { token: `${body}.${sign(secret, body)}`, expiresAt: new Date(payload.exp * 1000).toISOString() };
}

/** Returns the payload when valid, otherwise throws 401. */
export function verifyToken(secret, token, expectedTyp, nowMs = Date.now()) {
  if (typeof token !== 'string' || token.length > 2048 || !token.includes('.')) throw unauthorized();
  const [body, signature] = token.split('.');
  if (!body || !signature || !safeEqual(signature, sign(secret, body))) throw unauthorized();
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    throw unauthorized();
  }
  if (!payload || payload.typ !== expectedTyp || !payload.pn || !Number.isFinite(payload.exp)) throw unauthorized();
  if (payload.exp * 1000 < nowMs) throw unauthorized('This link or session has expired, please reopen Flexben from the chatbot');
  return payload;
}

export const keysMatch = safeEqual;
