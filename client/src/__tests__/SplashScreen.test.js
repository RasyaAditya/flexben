import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SplashScreen from '../components/SplashScreen.vue';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('SplashScreen', () => {
  it('plays, fades out and then reports done', () => {
    const w = mount(SplashScreen);
    expect(w.find('[data-testid="splash"]').exists()).toBe(true);
    expect(w.find('h1').attributes('aria-label')).toBe('HRIS');
    expect(w.text()).toContain('Flexible Benefit');
    expect(w.classes()).not.toContain('leaving');
    vi.advanceTimersByTime(2600);
    return w.vm.$nextTick().then(() => {
      expect(w.classes()).toContain('leaving');
      expect(w.emitted('done')).toBeUndefined();
      vi.advanceTimersByTime(700);
      expect(w.emitted('done')).toHaveLength(1);
    });
  });

  it('can be skipped by click and only reports done once', async () => {
    const w = mount(SplashScreen);
    await w.trigger('click');
    await w.trigger('click');
    vi.advanceTimersByTime(800);
    expect(w.emitted('done')).toHaveLength(1);
  });

  it('can be skipped with the Escape key', async () => {
    const w = mount(SplashScreen);
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await w.vm.$nextTick();
    vi.advanceTimersByTime(800);
    expect(w.emitted('done')).toHaveLength(1);
    w.unmount();
  });
});
