import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ErrorDialog from '../components/ErrorDialog.vue';
import ReimbForm from '../components/ReimbForm.vue';

vi.mock('../api.js', () => ({ api: { postForm: vi.fn() }, ApiError: class extends Error {} }));

const ctx = {
  balance: 5000000, entitlement: 8000000, used: 3000000, maxFileBytes: 5242880, maxFiles: 3,
  purposes: [
    { code: 'GFT', purpose: 'Gift Card', needsPhone: true, needsFile: false },
    { code: 'PEX', purpose: 'Personal Expenditure', needsPhone: false, needsFile: true },
  ],
};
const modal = { template: '<div><slot /><slot name="footer" /></div>' };
const mountForm = () => mount({ components: { ReimbForm, ErrorDialog }, props: ['ctx'], template: '<div><ReimbForm :ctx="ctx" /><ErrorDialog /></div>' }, { props: { ctx }, attachTo: document.body, global: { stubs: { ModalDialog: modal } } });

describe('ReimbForm', () => {
  it('shows Flexben Entitlement, Used and Balance while filling', () => {
    const t = mountForm().text();
    expect(t).toContain('Flexben Entitlement');
    expect(t).toContain('Flexben Used');
    expect(t).toContain('Flexben Balance');
    expect(t).toContain('8,000,000');
    expect(t).toContain('3,000,000');
  });

  it('Gift Card asks for a phone number only, with no file field', async () => {
    const w = mountForm();
    await w.find('select').setValue('GFT');
    expect(w.find('label[for="rf-number"]').text()).toBe('Phone number');
    expect(w.find('[data-testid="invoice-file"]').exists()).toBe(false);
    expect(w.find('[data-testid="gift-hint"]').exists()).toBe(true);
  });

  it('other purposes need an invoice number and a required invoice file', async () => {
    const w = mountForm();
    await w.find('select').setValue('PEX');
    expect(w.find('label[for="rf-number"]').text()).toBe('Invoice number');
    expect(w.find('[data-testid="invoice-file"]').exists()).toBe(true);
    await w.find('#rf-number').setValue('INV-1');
    await w.find('#rf-amount').setValue('100000');
    await w.find('form').trigger('submit');
    expect(w.text()).toContain('Attach the invoice file (PDF)');
    expect(document.body.textContent).toContain('Attach the invoice file (PDF)');
    expect(document.querySelector('[data-testid="error-dialog"]')).not.toBeNull();
  });
});
