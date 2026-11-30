import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import LoginView from '../views/LoginView.vue';
import { clearSession, session } from '../session.js';

vi.mock('../api.js', () => ({ api: { get: vi.fn(), post: vi.fn() }, ApiError: class extends Error {} }));
const { api } = await import('../api.js');

async function mountAt(url) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: LoginView },
      { path: '/', name: 'home', component: { template: '<div>home</div>' } },
    ],
  });
  router.push(url);
  await router.isReady();
  const wrapper = mount(LoginView, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => { vi.resetAllMocks(); clearSession(); });

describe('LoginView', () => {
  it('opens the default demo employee directly', async () => {
    api.get.mockResolvedValueOnce({ personNumber: '478992' });
    api.post.mockResolvedValueOnce({ sessionToken: 't1', expiresAt: '2999-01-01' });
    const { router } = await mountAt('/login');
    expect(api.post).toHaveBeenCalledWith('/api/demo/login', { personNumber: '478992' });
    expect(session.token).toBe('t1');
    expect(session.demo).toBe(true);
    expect(router.currentRoute.value.name).toBe('home');
  });
  it('shows the employee picker when switching users', async () => {
    api.get.mockResolvedValueOnce([{ personNumber: '478992', fullName: 'Dhanu Koentoro Djati', department: 'Human Resources', grade: 6 }]);
    const { wrapper } = await mountAt('/login?switch=1');
    expect(api.get).toHaveBeenCalledWith('/api/demo/users');
    expect(wrapper.text()).toContain('Dhanu Koentoro Djati');
    expect(wrapper.text()).toContain('Test mode');
  });
  it('falls back to the chatbot hint when demo mode is off', async () => {
    api.get.mockRejectedValue(new Error('404'));
    const { wrapper } = await mountAt('/login');
    expect(wrapper.text()).toContain('Open Flexben from the chatbot');
    expect(session.token).toBeFalsy();
  });
  it('exchanges the chatbot link token for a session', async () => {
    api.post.mockResolvedValueOnce({ sessionToken: 't2', expiresAt: '2999-01-01' });
    await mountAt('/login?token=abc');
    expect(api.post).toHaveBeenCalledWith('/api/auth/exchange', { token: 'abc' });
    expect(session.token).toBe('t2');
    expect(session.demo).toBe(false);
  });
});
