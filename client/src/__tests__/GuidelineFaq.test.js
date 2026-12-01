import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import GuidelineFaq from '../components/GuidelineFaq.vue';

describe('GuidelineFaq', () => {
  it('renders the guideline panel and toggles to the FAQ', async () => {
    const w = mount(GuidelineFaq);
    expect(w.find('[data-testid="guideline-panel"]').exists()).toBe(true);
    const tabs = w.findAll('[role="tab"], .seg button');
    const faqTab = tabs.find((b) => /faq/i.test(b.text()));
    await faqTab.trigger('click');
    expect(w.find('[data-testid="faq-panel"]').exists()).toBe(true);
  });
});
