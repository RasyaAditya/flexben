import { clearSession, session } from './session.js';

export class ApiError extends Error {
  constructor(message, status = 0, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(method, url, { body, form, blob = false } = {}) {
  const headers = {};
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch {
    throw new ApiError('Unable to reach the server. Check your connection and try again.', 0, 'NETWORK');
  }
  if (!res.ok) {
    let message = 'Something went wrong, please try again';
    let code = null;
    try {
      const json = await res.json();
      message = json?.error?.message || message;
      code = json?.error?.code || null;
    } catch {
      /* the response is not JSON */
    }
    if (res.status === 401 && session.token) {
      clearSession();
      onUnauthorized();
    }
    throw new ApiError(message, res.status, code);
  }
  return blob ? res.blob() : res.json();
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, { body }),
  postForm: (url, form) => request('POST', url, { form }),
  blob: (url) => request('GET', url, { blob: true }),
};
