import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import ErrorDialog from '../components/ErrorDialog.vue';
import { closeErrorDialog, showErrorDialog } from '../composables/useErrorDialog.js';
import { useToast } from '../composables/useToast.js';

const open = () => mount(ErrorDialog, { attachTo: document.body });

describe('ErrorDialog', () => {
  beforeEach(() => { closeErrorDialog(); document.body.innerHTML = ''; });

  it('stays hidden until an error is raised', () => {
    open();
    expect(document.querySelector('[data-testid="error-dialog"]')).toBeNull();
  });

  it('shows the message in a popup and closes with OK', async () => {
    const w = open();
    showErrorDialog('Insufficient Flexben balance');
    await w.vm.$nextTick();
    expect(document.querySelector('[data-testid="error-dialog"]').textContent).toContain('Insufficient Flexben balance');
    document.querySelector('[data-testid="error-ok"]').click();
    await w.vm.$nextTick();
    expect(document.querySelector('[data-testid="error-dialog"]')).toBeNull();
  });

  it('is centered on every screen size', async () => {
    const w = open();
    showErrorDialog('x');
    await w.vm.$nextTick();
    expect(document.querySelector('.modal-backdrop').classList.contains('is-center')).toBe(true);
  });

  it('routes toast.error through the popup', async () => {
    const w = open();
    useToast().error('Cannot cancel');
    await w.vm.$nextTick();
    expect(document.body.textContent).toContain('Cannot cancel');
  });
});
