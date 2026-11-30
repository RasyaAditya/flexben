import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ModalDialog from '../components/ModalDialog.vue';

describe('ModalDialog', () => {
  it('menutup dengan Escape', async () => {
    const w = mount(ModalDialog, { props: { title: 'Uji' }, slots: { default: '<p>isi</p>' }, attachTo: document.body });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    w.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(w.emitted('close')).toBeTruthy();
    w.unmount();
  });
  it('tidak menutup dengan Escape bila closable=false', () => {
    const w = mount(ModalDialog, { props: { title: 'Uji', closable: false }, attachTo: document.body });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(w.emitted('close')).toBeFalsy();
    w.unmount();
  });
});
