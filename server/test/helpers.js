import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db.js';
import { seedDatabase } from '../src/seed.js';

/** Waktu tetap: 30 Nov 2026 10:00 WIB. Data dummy dibuat relatif terhadap tanggal ini. */
export const NOW = new Date('2026-11-30T03:00:00Z');
export const TODAY = '2026-11-30';

export async function startApp(overrides = {}) {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flexben-test-'));
  const config = { ...loadConfig({}), uploadDir, clientDir: path.join(uploadDir, 'none'), ...overrides };
  const db = openDb(':memory:');
  seedDatabase(db, TODAY);
  const app = createApp({ db, config, clock: () => NOW });
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function call(method, url, { token, body, form } = {}) {
    const headers = {};
    if (token) headers.authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(base + url, { method, headers, body: payload });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  }

  async function login(personNumber) {
    const r = await call('POST', '/api/demo/login', { body: { personNumber } });
    return r.data.sessionToken;
  }

  const close = async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(uploadDir, { recursive: true, force: true });
  };
  return { base, call, login, db, config, close };
}

export const pdfBlob = (text = 'bukti') => new Blob([Buffer.from(`%PDF-1.4\n%${text}\n`)], { type: 'application/pdf' });

export function reimbForm(data, files = []) {
  const form = new FormData();
  form.set('data', JSON.stringify(data));
  for (const f of files) form.append('files', f.blob, f.name);
  return form;
}
