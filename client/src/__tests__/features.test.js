import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import App from '../App.vue';
import { features } from '../features.js';
import { session } from '../session.js';
import { splash } from '../splash.js';

describe('navigation', () => {
  it('hides the Rules tab while the flag is off', async () => {
    expect(features.rulesTab).toBe(false);
    splash.done = true;
    session.token = 't';
    session.profile = { fullName: 'A B', department: 'X', grade: 1 };
    const stub = { template: '<i />' };
    const router = createRouter({ history: createMemoryHistory(), routes: ['/', '/registration', '/reimbursement', '/rules'].map((path, i) => ({ path, name: i === 0 ? 'home' : path.slice(1), component: stub })) });
    router.push('/');
    await router.isReady();
    const w = mount(App, { global: { plugins: [router] } });
    const labels = w.findAll('.tab').map((t) => t.text());
    expect(labels).toEqual(['Home', 'Registration', 'Reimbursement']);
    expect(w.find('.brand-name').text()).toBe('Flexible Benefit');
  });
});
