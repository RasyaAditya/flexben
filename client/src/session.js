import { reactive } from 'vue';

const KEY = 'flexben.session';

function read() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && data.token && new Date(data.expiresAt).getTime() > Date.now() ? data : null;
  } catch {
    return null;
  }
}

const saved = read();

/** The session is kept in sessionStorage (gone when the tab is closed). */
export const session = reactive({
  token: saved?.token || '',
  expiresAt: saved?.expiresAt || '',
  demo: Boolean(saved?.demo),
  profile: null,
});

export function setSession(token, expiresAt, demo = false) {
  session.token = token;
  session.expiresAt = expiresAt;
  session.demo = demo;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ token, expiresAt, demo }));
  } catch {
    /* storage unavailable, the session lives as long as the page stays open */
  }
}

export function clearSession() {
  session.token = '';
  session.expiresAt = '';
  session.demo = false;
  session.profile = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export const isLoggedIn = () => Boolean(session.token);
