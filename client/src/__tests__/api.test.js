import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, setUnauthorizedHandler } from '../api.js';
import { session, clearSession, setSession } from '../session.js';

const respond = (status, json) => vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => json });

afterEach(() => { vi.unstubAllGlobals(); clearSession(); });

describe('api', () => {
  it('melempar ApiError dengan pesan server', async () => {
    vi.stubGlobal('fetch', respond(400, { error: { message: 'Nominal melebihi saldo', code: 'BAD_REQUEST' } }));
    await expect(api.get('/api/me')).rejects.toMatchObject({ name: 'ApiError', status: 400, message: 'Nominal melebihi saldo', code: 'BAD_REQUEST' });
  });
  it('pesan jaringan ramah saat fetch gagal', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('x')));
    const err = await api.get('/api/me').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('NETWORK');
  });
  it('401 dengan sesi memanggil handler dan menghapus sesi', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    setSession('abc', '2999-01-01');
    vi.stubGlobal('fetch', respond(401, { error: { message: 'Sesi berakhir' } }));
    await expect(api.get('/api/me')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(session.token).toBeFalsy();
  });
  it('mengirim header Bearer bila ada token', async () => {
    setSession('tok', '2999-01-01');
    const f = respond(200, {});
    vi.stubGlobal('fetch', f);
    await api.get('/api/me');
    expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
  });
});
