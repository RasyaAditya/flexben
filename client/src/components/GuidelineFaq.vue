<script setup>
import { ref } from 'vue';
import { FAQ, GUIDELINE_FOOTNOTE, IMPORTANT, REDEMPTION } from '../guidelineContent.js';
import Icon from './Icon.vue';

const tab = ref('guideline');
const open = ref(0);

const toggle = (i) => { open.value = open.value === i ? -1 : i; };
const segments = (bullet) => (Array.isArray(bullet) ? bullet : [bullet]);
</script>

<template>
  <section id="guideline" class="card gf" aria-labelledby="gf-title" data-testid="guideline-faq">
    <div class="gf-head">
      <div>
        <h2 id="gf-title" class="gf-title">Guideline &amp; FAQ</h2>
        <p class="gf-sub">What you can redeem with Flexben, and answers to common questions.</p>
      </div>
      <div class="seg" role="tablist" aria-label="Guideline and FAQ">
        <button id="gf-tab-guideline" type="button" role="tab" class="seg-btn" :class="{ on: tab === 'guideline' }" :aria-selected="tab === 'guideline'" aria-controls="gf-panel-guideline" @click="tab = 'guideline'"><Icon name="gift" :size="16" /> Guideline</button>
        <button id="gf-tab-faq" type="button" role="tab" class="seg-btn" :class="{ on: tab === 'faq' }" :aria-selected="tab === 'faq'" aria-controls="gf-panel-faq" @click="tab = 'faq'"><Icon name="help" :size="16" /> FAQ</button>
      </div>
    </div>

    <div v-if="tab === 'guideline'" id="gf-panel-guideline" role="tabpanel" aria-labelledby="gf-tab-guideline" class="gf-body" data-testid="guideline-panel">
      <h3 class="gf-h3">Types that can be redeemed</h3>
      <div class="cats">
        <article v-for="c in REDEMPTION" :key="c.category" class="cat" :class="`tone-${c.tone}`">
          <header class="cat-head"><span class="cat-ico"><Icon :name="c.icon" :size="20" /></span><h4>{{ c.category }}</h4></header>
          <ul class="cat-list">
            <li v-for="it in c.items" :key="it.type"><span class="cat-type">{{ it.type }}</span><small v-if="it.note" class="cat-note">{{ it.note }}</small></li>
          </ul>
        </article>
      </div>
      <p class="foot"><Icon name="info" :size="15" /> {{ GUIDELINE_FOOTNOTE }}</p>
    </div>

    <div v-else id="gf-panel-faq" role="tabpanel" aria-labelledby="gf-tab-faq" class="gf-body" data-testid="faq-panel">
      <ol class="faq">
        <li v-for="(f, i) in FAQ" :key="f.q" class="faq-item" :class="{ open: open === i }">
          <h3 class="faq-q">
            <button type="button" :id="`faq-q-${i}`" :aria-expanded="open === i" :aria-controls="`faq-a-${i}`" @click="toggle(i)">
              <span class="faq-no">{{ i + 1 }}</span>
              <span class="faq-text">{{ f.q }}</span>
              <Icon name="chevron" :size="18" class="faq-chev" />
            </button>
          </h3>
          <div v-if="open === i" :id="`faq-a-${i}`" role="region" :aria-labelledby="`faq-q-${i}`" class="faq-a">
            <div v-if="f.table" class="table-wrap">
              <table class="table leave">
                <thead><tr><th v-for="c in f.table.columns" :key="c">{{ c }}</th></tr></thead>
                <tbody><tr v-for="r in f.table.rows" :key="r.join('|')"><td v-for="(cell, ci) in r" :key="ci" :class="{ strong: ci === 0 }">{{ cell }}</td></tr></tbody>
              </table>
            </div>
            <p v-for="p in f.paragraphs || []" :key="p">{{ p }}</p>
            <ul v-if="f.bullets" class="bul">
              <li v-for="(b, bi) in f.bullets" :key="bi">
                <template v-for="(s, si) in segments(b)" :key="si">
                  <span v-if="typeof s === 'string'">{{ s }}</span>
                  <span v-else-if="s.bad" class="bad">{{ s.bad }}</span>
                  <span v-else-if="s.u" class="u">{{ s.u }}</span>
                  <strong v-else>{{ s.strong }}</strong>
                </template>
              </li>
            </ul>
            <p v-if="f.note" class="note"><strong>{{ f.note.title }}:</strong> {{ f.note.text }}</p>
          </div>
        </li>
      </ol>
    </div>

    <aside class="important" aria-label="Important">
      <span class="important-ico"><Icon name="alert" :size="20" /></span>
      <ul><li v-for="t in IMPORTANT" :key="t">{{ t }}</li></ul>
    </aside>
  </section>
</template>

<style scoped>
.gf { overflow: hidden; }
.gf-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; padding: 20px 20px 0; }
.gf-title { font-size: 19px; font-weight: 800; letter-spacing: -.02em; }
.gf-sub { color: var(--muted); font-size: 13.5px; margin-top: 2px; }
.seg { display: inline-flex; padding: 4px; gap: 4px; border-radius: 14px; background: #eef0fb; }
.seg-btn { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; padding: 8px 16px; border-radius: 11px; font-weight: 700; font-size: 13.5px; color: var(--muted); }
.seg-btn.on { background: #fff; color: var(--blue); box-shadow: 0 2px 8px rgba(40, 50, 140, .12); }
.gf-body { padding: 18px 20px 6px; }
.gf-h3 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); font-weight: 800; margin-bottom: 12px; }
.cats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.cat { border: 1px solid var(--line); border-radius: 18px; padding: 14px 16px; background: #fff; --t: #2b36d9; --ts: #e6ecff; }
.cat-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.cat-head h4 { margin: 0; font-size: 15px; font-weight: 800; }
.cat-ico { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: var(--ts); color: var(--t); flex: none; }
.tone-violet { --t: #6d3be8; --ts: #efe9ff; } .tone-sky { --t: #0a7fb8; --ts: #e1f3fb; } .tone-rose { --t: #d6336c; --ts: #ffe8ee; }
.tone-teal { --t: #0b8a7a; --ts: #dff5f1; } .tone-pink { --t: #c2255c; --ts: #ffe3ef; } .tone-gold { --t: #9a6b12; --ts: #fff1cf; } .tone-green { --t: #0b7a4b; --ts: #e0f5ec; }
.cat-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.cat-list li { display: grid; gap: 1px; padding-left: 14px; position: relative; }
.cat-list li::before { content: ''; position: absolute; left: 0; top: 8px; width: 6px; height: 6px; border-radius: 50%; background: var(--t); opacity: .7; }
.cat-type { font-weight: 600; font-size: 14px; }
.cat-note { color: var(--muted); font-size: 12.5px; }
.foot { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 12.5px; margin: 14px 0 8px; }
.faq { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.faq-item { border: 1px solid var(--line); border-radius: 16px; background: #fff; overflow: hidden; }
.faq-item.open { border-color: #cfd5ff; box-shadow: 0 6px 20px rgba(40, 50, 140, .07); }
.faq-q { margin: 0; font-size: 15px; }
.faq-q button { width: 100%; display: flex; align-items: center; gap: 12px; text-align: left; padding: 14px 16px; border: 0; background: transparent; font-weight: 700; }
.faq-no { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #e6ecff; color: #2b36d9; font-size: 13px; font-weight: 800; flex: none; }
.faq-text { flex: 1; min-width: 0; line-height: 1.4; }
.faq-chev { flex: none; color: var(--muted); transition: transform .2s; }
.open .faq-chev { transform: rotate(180deg); }
.faq-a { padding: 0 16px 16px 56px; display: grid; gap: 10px; color: #3a3f5c; font-size: 14.5px; }
.faq-a p { margin: 0; }
.bul { margin: 0; padding-left: 18px; display: grid; gap: 6px; }
.bad { color: var(--bad); font-weight: 700; }
.u { text-decoration: underline; font-weight: 600; }
.note { background: #fff7e0; border-radius: 12px; padding: 10px 14px; color: #7a5200; }
.leave th, .leave td { padding: 9px 12px; font-size: 13px; }
.leave th { text-transform: none; letter-spacing: 0; font-size: 12.5px; background: #f4f6ff; }
.leave .strong { font-weight: 800; }
.important { display: flex; gap: 12px; align-items: flex-start; margin: 14px 20px 20px; padding: 14px 16px; border-radius: 16px; background: #fff4de; color: #7a4a00; }
.important ul { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: 13.5px; font-weight: 600; }
.important-ico { color: #d68a00; flex: none; margin-top: 1px; }
@media (max-width: 760px) { .cats { grid-template-columns: minmax(0, 1fr); } .faq-a { padding-left: 16px; } .gf-head { padding: 16px 16px 0; } .gf-body { padding: 14px 16px 4px; } .important { margin: 12px 16px 16px; } }
</style>
