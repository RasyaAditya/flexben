import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RegistrationView from '../views/RegistrationView.vue';
import { features } from '../features.js';

vi.mock('../api.js', () => ({ api: { get: vi.fn(), post: vi.fn() }, ApiError: class extends Error {} }));
const { api } = await import('../api.js');

const ctx = {
  canSubmit: true, registered: false, limitEnabled: true, leaveLeft: 6, specialEligible: false, specialRemaining: 0,
  perDay: 1000000, medicalAmount: 7601000, termlifeAmount: 781875, balance: 0, period: { batch: 1 }, annualLeaveLeft: 6,
};
const history = [{ id: 1, status: 'ACTIVE', statusLabel: 'Active', canCancel: true, total: 7601000, medical: true, batch: 1, periodYear: 2026, registeredAt: '2026-04-10T00:00:00' }];

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockImplementation(async (url) => (url.includes('history') || url.includes('registrations') ? history : ctx));
});

describe('RegistrationView', () => {
  it('keeps the registration Cancel button hidden while the flag is off', async () => {
    expect(features.registrationCancel).toBe(false);
    const w = mount(RegistrationView, { global: { stubs: { RouterLink: true } } });
    await flushPromises();
    const cancel = w.findAll('button').filter((b) => b.text() === 'Cancel');
    expect(cancel).toHaveLength(0);
  });
});
