<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import Icon from './Icon.vue';

const emit = defineEmits(['done']);
const SHOW_MS = 2600;
const FADE_MS = 600;
const WORD = ['H', 'R', 'I', 'S'];
const ORBIT = ['wallet', 'heart', 'shield', 'calendar', 'gift'];
const leaving = ref(false);
const percent = ref(0);
let t1 = 0;
let t2 = 0;
let tick = 0;

function reducedMotion() {
  return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function finish() {
  if (leaving.value) return;
  leaving.value = true;
  percent.value = 100;
  clearTimeout(t1);
  clearInterval(tick);
  t2 = setTimeout(() => emit('done'), FADE_MS);
}

function onKey(e) {
  if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
}

onMounted(() => {
  const total = reducedMotion() ? 500 : SHOW_MS;
  t1 = setTimeout(finish, total);
  const started = Date.now();
  tick = setInterval(() => {
    const p = Math.min(1, (Date.now() - started) / (total - 200));
    percent.value = Math.round((1 - (1 - p) ** 3) * 100);
  }, 60);
  globalThis.addEventListener('keydown', onKey);
});

onBeforeUnmount(() => {
  clearTimeout(t1);
  clearTimeout(t2);
  clearInterval(tick);
  globalThis.removeEventListener('keydown', onKey);
});
</script>

<template>
  <div class="splash" :class="{ leaving }" role="status" aria-label="Loading Flexben" data-testid="splash" @click="finish">
    <div class="blob b1" aria-hidden="true" />
    <div class="blob b2" aria-hidden="true" />
    <div class="blob b3" aria-hidden="true" />
    <div class="grid" aria-hidden="true" />

    <div class="center">
      <div class="stage" aria-hidden="true">
        <div class="orbit">
          <span v-for="(n, i) in ORBIT" :key="n" class="sat" :style="{ '--i': i }">
            <span class="sat-in"><Icon :name="n" :size="16" /></span>
          </span>
        </div>
        <svg class="ring-svg" viewBox="0 0 160 160" width="160" height="160">
          <defs>
            <linearGradient id="spl-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#8fa2ff" />
              <stop offset="1" stop-color="#ffffff" />
            </linearGradient>
          </defs>
          <circle class="ring-bg" cx="80" cy="80" r="70" />
          <circle class="ring" cx="80" cy="80" r="70" />
        </svg>
        <div class="mark">
          <span class="mark-shine" />
          <span class="mark-core">HR</span>
        </div>
      </div>

      <h1 class="word" aria-label="HRIS">
        <span v-for="(c, i) in WORD" :key="c" class="ch" :style="{ '--d': `${0.55 + i * 0.09}s` }" aria-hidden="true">{{ c }}</span>
      </h1>
      <p class="sub"><span class="line" />Flexible Benefit<span class="line" /></p>
    </div>

    <div class="loader" aria-hidden="true">
      <div class="track"><span class="fill" :style="{ width: percent + '%' }" /></div>
      <span class="pct">{{ percent }}%</span>
    </div>
  </div>
</template>

<style scoped>
.splash { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; overflow: hidden; color: #fff; cursor: pointer;
  background: radial-gradient(120% 90% at 50% 0%, #1a1fb8 0%, #0a0c66 45%, #05063a 100%);
  transition: opacity .6s ease, transform .6s cubic-bezier(.6, 0, .2, 1), filter .6s ease; }
.splash.leaving { opacity: 0; transform: scale(1.12); filter: blur(6px); pointer-events: none; }

.blob { position: absolute; border-radius: 50%; filter: blur(70px); opacity: .55; animation: drift 9s ease-in-out infinite alternate; }
.b1 { width: 46vmax; height: 46vmax; left: -14vmax; top: -16vmax; background: #4b5cff; }
.b2 { width: 40vmax; height: 40vmax; right: -12vmax; bottom: -14vmax; background: #8a5cff; animation-delay: -3s; }
.b3 { width: 28vmax; height: 28vmax; left: 38%; top: 52%; background: #1fb6ff; opacity: .28; animation-delay: -6s; }
.grid { position: absolute; inset: 0; opacity: .5; pointer-events: none;
  background-image: linear-gradient(rgba(255, 255, 255, .05) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, .05) 1px, transparent 1px);
  background-size: 44px 44px; -webkit-mask-image: radial-gradient(circle at 50% 45%, #000 0%, transparent 68%); mask-image: radial-gradient(circle at 50% 45%, #000 0%, transparent 68%); }

.center { position: relative; display: grid; justify-items: center; gap: 4px; }
.stage { position: relative; width: 200px; height: 200px; display: grid; place-items: center; animation: pop .8s cubic-bezier(.2, .9, .2, 1) both; }
.ring-svg { position: absolute; transform: rotate(-90deg); }
.ring-bg { fill: none; stroke: rgba(255, 255, 255, .14); stroke-width: 3; }
.ring { fill: none; stroke: url(#spl-g); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 440; stroke-dashoffset: 440; animation: draw 1.5s .3s cubic-bezier(.4, 0, .2, 1) forwards; filter: drop-shadow(0 0 6px rgba(143, 162, 255, .8)); }

.orbit { position: absolute; inset: 0; animation: spin 14s linear infinite; }
.sat { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform: rotate(calc(var(--i) * 72deg)) translateY(-100px); }
.sat-in { position: absolute; left: -16px; top: -16px; width: 32px; height: 32px; border-radius: 12px; display: grid; place-items: center;
  background: rgba(255, 255, 255, .12); border: 1px solid rgba(255, 255, 255, .28); backdrop-filter: blur(6px); color: #dfe5ff;
  transform: rotate(calc(var(--i) * -72deg)); opacity: 0; animation: sat-in .6s calc(.9s + var(--i) * .12s) cubic-bezier(.2, .9, .2, 1) forwards, counter 14s linear infinite; }

.mark { position: relative; width: 92px; height: 92px; border-radius: 30px; display: grid; place-items: center; overflow: hidden;
  background: linear-gradient(145deg, #ffffff 0%, #dfe5ff 100%); box-shadow: 0 0 0 1px rgba(255, 255, 255, .6), 0 18px 50px rgba(75, 92, 255, .55), 0 0 60px rgba(143, 162, 255, .5); animation: float 4s 1s ease-in-out infinite; }
.mark-core { position: relative; font-weight: 800; font-size: 34px; letter-spacing: .02em; color: #00008f; }
.mark-shine { position: absolute; top: -20%; bottom: -20%; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255, 255, 255, .95), transparent); transform: skewX(-18deg); animation: shine 1.4s 1.1s ease-out forwards; }

.word { margin: 14px 0 0; display: flex; gap: .3em; font-size: 34px; font-weight: 800; letter-spacing: .02em; }
.ch { display: inline-block; opacity: 0; transform: translateY(14px) scale(.9); filter: blur(6px); animation: letter .6s var(--d) cubic-bezier(.2, .9, .2, 1) forwards; }
.sub { margin: 0; display: flex; align-items: center; gap: 12px; font-size: 12px; letter-spacing: .32em; text-transform: uppercase; color: #b9c3ff; opacity: 0; animation: fade .7s 1.05s ease forwards; }
.line { width: 26px; height: 1px; background: linear-gradient(90deg, transparent, #8fa2ff); }
.line:last-child { background: linear-gradient(90deg, #8fa2ff, transparent); }

.loader { position: absolute; left: 50%; bottom: 13vh; width: 190px; margin-left: -95px; display: grid; justify-items: center; gap: 8px; opacity: 0; animation: fade .5s .4s ease forwards; }
.track { width: 100%; height: 4px; border-radius: 4px; background: rgba(255, 255, 255, .16); overflow: hidden; }
.fill { display: block; height: 100%; border-radius: 4px; background: linear-gradient(90deg, #6f82ff, #ffffff); box-shadow: 0 0 12px rgba(143, 162, 255, .9); transition: width .12s linear; }
.pct { font-size: 12px; letter-spacing: .12em; color: #b9c3ff; font-variant-numeric: tabular-nums; }

@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes pop { from { opacity: 0; transform: scale(.7); } to { opacity: 1; transform: scale(1); } }
@keyframes letter { to { opacity: 1; transform: none; filter: none; } }
@keyframes fade { to { opacity: 1; } }
@keyframes sat-in { from { opacity: 0; scale: .3; } to { opacity: 1; scale: 1; } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes counter { to { rotate: -360deg; } }
@keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes shine { to { left: 130%; } }
@keyframes drift { from { transform: translate(0, 0) scale(1); } to { transform: translate(4vmax, 3vmax) scale(1.12); } }
@media (prefers-reduced-motion: reduce) {
  .blob, .orbit, .sat-in, .mark { animation: none; }
  .sat-in { opacity: 1; }
}
</style>
