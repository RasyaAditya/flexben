import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import HomeView from '../views/HomeView.vue';
import { session } from '../session.js';

vi.mock('../api.js', () => ({ api: { get: vi.fn(), post: vi.fn() }, ApiError: class extends Error {} }));
const { api } = await import('../api.js');

const profile = { fullName: 'Dhanu Koentoro Djati', workerStatus: 'FTE', grade: 6, maritalLabel: 'K0 - Spouse Covered', period: { batch: 1, registrationOpen: true, reimbursementOpen: true, startDate: '2026-04-01', endDate: '2027-03-31' } };
const empty = { year: 2026, years: [2026], registered: false, entitlement: 0, used: 0, balance: 0, usedPercent: 0, reimbursementCount: 0, rows: [], recent: [] };
const filled = {
  year: 2026, years: [2026], registered: true, entitlement: 14382875, used: 2500000, balance: 11882875, usedPercent: 17, reimbursementCount: 1,
  rows: [{ id: 1, batch: 1, annualLeave: 6000000, specialReward: 0, medical: 7601000, termlife: 781875, total: 14382875, createdAt: '2026-04-10T00:00:00' }],
  recent: [{ id: 9, purpose: 'MCU', status: 'RECORDED', statusLabel: 'Recorded', amount: 2500000, submittedAt: '2026-06-18T10:00:00', invoiceOrPhoneNo: 'INV-1' }],
};

async function mountHome(summary) {
  api.get.mockImplementation(async (url) => (url.startsWith('/api/me') ? profile : summary));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: HomeView }, { path: '/registration', component: { template: '<i />' } }, { path: '/reimbursement', component: { template: '<i />' } }] });
  router.push('/');
  await router.isReady();
  const w = mount(HomeView, { global: { plugins: [router] } });
  await flushPromises();
  return w;
}

beforeEach(() => { vi.resetAllMocks(); session.profile = profile; });

describe('HomeView', () => {
  it('shows the Registration onboarding and no balance before registering', async () => {
    const w = await mountHome(empty);
    expect(w.text()).toContain('Welcome to Flexben');
    expect(w.text()).toContain('Start Registration');
    expect(w.find('.hero').exists()).toBe(false);
    expect(w.text()).not.toContain('Latest reimbursements');
    expect(w.find('a[href="/registration"]').exists()).toBe(true);
  });

  it('shows the balance, breakdown and reimbursements after registering', async () => {
    const w = await mountHome(filled);
    expect(w.find('.welcome').exists()).toBe(false);
    expect(w.find('.hero').text()).toContain('11,882,875');
    expect(w.text()).toContain('Balance breakdown');
    expect(w.text()).toContain('Latest reimbursements');
    expect(w.text()).not.toContain('Request');
  });

  it('uses the Flexben naming and drops used/total/progress from the hero', async () => {
    const w = await mountHome(filled);
    const hero = w.find('.hero').text();
    expect(hero).toContain('Flexben Balance');
    expect(hero).not.toContain('Used');
    expect(hero).not.toContain('Total');
    expect(w.find('.hero [role="progressbar"]').exists()).toBe(false);
    expect(w.find('.quick').exists()).toBe(false);
    expect(w.find('.hero a.hist[aria-label="Reimbursement history"]').exists()).toBe(true);
    expect(w.text()).toContain('Flexben Entitlement');
    expect(w.text()).toContain('Flexben Used');
    expect(w.text()).not.toContain('Remaining Flexben');
    expect(w.text()).not.toContain('Total balance');
  });

  it('shows the Guideline & FAQ below the welcome section', async () => {
    const w = await mountHome(filled);
    expect(w.find('[data-testid="guideline-faq"]').exists()).toBe(true);
  });
});
