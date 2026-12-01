import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SplashScreen from '../components/SplashScreen.vue';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('SplashScreen', () => {
  it('plays, fades out and then reports done', () => {
    const w = mount(SplashScreen);
    expect(w.find('[data-testid="splash"]').exists()).toBe(true);
    expect(w.find('h1').attributes('aria-label')).toBe('HyPE');
    expect(w.text()).toContain('Flexible Benefit');
    expect(w.classes()).not.toContain('leaving');
    vi.advanceTimersByTime(2600);
    return w.vm.$nextTick().then(() => {
      expect(w.classes()).toContain('leaving');
      expect(w.emitted('done')).toBeUndefined();
      vi.advanceTimersByTime(1000);
      expect(w.emitted('done')).toHaveLength(1);
    });
  });

  it('can be skipped by click and only reports done once', async () => {
    const w = mount(SplashScreen);
    await w.trigger('click');
    await w.trigger('click');
    vi.advanceTimersByTime(1000);
    expect(w.emitted('done')).toHaveLength(1);
  });

  it('can be skipped with the Escape key', async () => {
    const w = mount(SplashScreen);
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await w.vm.$nextTick();
    vi.advanceTimersByTime(1000);
    expect(w.emitted('done')).toHaveLength(1);
    w.unmount();
  });

  it('flies the logo onto the header logo when it is on the page, then cleans up', async () => {
    const target = document.createElement('span');
    target.className = 'brand-mark';
    target.getBoundingClientRect = () => ({ left: 20, top: 10, width: 36, height: 36 });
    document.body.appendChild(target);
    const w = mount(SplashScreen, { attachTo: document.body });
    w.find('.mark').element.getBoundingClientRect = () => ({ left: 100, top: 300, width: 92, height: 92 });
    await w.trigger('click');
    expect(document.documentElement.classList.contains('splash-flying')).toBe(true);
    expect(w.find('.mark').attributes('style')).toContain('translate(');
    expect(w.classes()).toContain('flying');
    vi.advanceTimersByTime(1000);
    expect(document.documentElement.classList.contains('splash-flying')).toBe(false);
    expect(w.emitted('done')).toHaveLength(1);
    w.unmount();
    target.remove();
  });

  it('just fades out when there is no header logo to land on', async () => {
    const w = mount(SplashScreen);
    await w.trigger('click');
    expect(w.classes()).not.toContain('flying');
    expect(document.documentElement.classList.contains('splash-flying')).toBe(false);
  });
});
