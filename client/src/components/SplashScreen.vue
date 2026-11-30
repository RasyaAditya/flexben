<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const emit = defineEmits(['done']);
const SHOW_MS = 2400;
const FLIGHT_MS = 900;
const leaving = ref(false);
const flying = ref(false);
const mark = ref(null);
const markStyle = ref({});
let t1 = 0;
let t2 = 0;

function reducedMotion() {
  return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Moves the splash logo onto the real header logo so the hand-over to the app looks like one motion. */
function flyToHeader() {
  const target = document.querySelector('.brand-mark');
  const from = mark.value?.getBoundingClientRect();
  if (!target || !from || !from.width) return false;
  const to = target.getBoundingClientRect();
  if (!to.width) return false;
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  document.documentElement.classList.add('splash-flying');
  markStyle.value = { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})` };
  return true;
}

function finish() {
  if (leaving.value) return;
  leaving.value = true;
  clearTimeout(t1);
  flying.value = flyToHeader();
  t2 = setTimeout(() => {
    document.documentElement.classList.remove('splash-flying');
    emit('done');
  }, FLIGHT_MS);
}

function onKey(e) {
  if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
}

onMounted(() => {
  t1 = setTimeout(finish, reducedMotion() ? 500 : SHOW_MS);
  globalThis.addEventListener('keydown', onKey);
});

onBeforeUnmount(() => {
  clearTimeout(t1);
  clearTimeout(t2);
  document.documentElement.classList.remove('splash-flying');
  globalThis.removeEventListener('keydown', onKey);
});
</script>

<template>
  <div class="splash" :class="{ leaving, flying }" role="status" aria-label="Loading Flexben" data-testid="splash" @click="finish">
    <div class="backdrop" aria-hidden="true">
      <span class="blob b1" />
      <span class="blob b2" />
    </div>
    <div class="fx ring-wrap" aria-hidden="true">
      <svg class="ring-svg" viewBox="0 0 140 140" width="140" height="140">
        <circle class="ring-bg" cx="70" cy="70" r="64" />
        <circle class="ring" cx="70" cy="70" r="64" />
      </svg>
    </div>
    <div ref="mark" class="mark" :style="markStyle" aria-hidden="true">
      <span class="mark-core">HR</span>
      <span class="mark-end">F</span>
    </div>
    <div class="text fx">
      <h1 class="word" aria-label="HRIS">HRIS</h1>
      <p class="sub">Flexible Benefit</p>
    </div>
    <div class="fx" aria-hidden="true"><div class="bar"><span class="fill" /></div></div>
  </div>
</template>

<style scoped>
/* The logo sits at the same spot as the boot screen in index.html, so the hand-over from boot to splash does not jump. */
.splash { position: fixed; inset: 0; z-index: 1000; cursor: pointer; color: #fff; }
.splash.leaving { pointer-events: none; }
.splash.leaving:not(.flying) { transition: opacity .5s ease; opacity: 0; }
.backdrop { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(120% 90% at 50% 0%, #1a1fb8 0%, #0a0c66 48%, #05063a 100%); }
.blob { position: absolute; border-radius: 50%; filter: blur(80px); opacity: .45; animation: drift 8s ease-in-out infinite alternate; }
.b1 { width: 70vmax; height: 70vmax; left: -25vmax; top: -30vmax; background: #4b5cff; }
.b2 { width: 60vmax; height: 60vmax; right: -25vmax; bottom: -30vmax; background: #7a5cff; animation-delay: -4s; }
.fx { transition: opacity .3s ease; }
.leaving .fx { opacity: 0; }
/* With a header to land on, the dark stays until the logo is nearly there, then reveals the app. */
.flying .backdrop { transition: opacity .3s ease .55s; opacity: 0; }

.ring-wrap { position: absolute; left: 50%; top: 42%; width: 140px; height: 140px; margin: -70px 0 0 -70px; }
.ring-svg { transform: rotate(-90deg); }
.ring-bg { fill: none; stroke: rgba(255, 255, 255, .12); stroke-width: 2; }
.ring { fill: none; stroke: rgba(255, 255, 255, .85); stroke-width: 2.5; stroke-linecap: round; stroke-dasharray: 402; stroke-dashoffset: 402; animation: draw 1.7s .2s cubic-bezier(.4, 0, .2, 1) forwards; }

.mark { position: absolute; left: 50%; top: 42%; width: 88px; height: 88px; margin: -44px 0 0 -44px; border-radius: 28px; display: grid; place-items: center; overflow: hidden;
  background: linear-gradient(145deg, #ffffff, #e3e8ff); box-shadow: 0 16px 40px rgba(20, 30, 200, .45); transition: transform .8s cubic-bezier(.65, 0, .25, 1), box-shadow .8s ease; }
.mark-core { color: #00008f; font-weight: 800; font-size: 32px; letter-spacing: .01em; transition: opacity .2s ease .1s; }
.mark-end { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-weight: 800; font-size: 46px; background: linear-gradient(135deg, #1a20b8, #4650e6); opacity: 0; transition: opacity .3s ease .4s; }
.flying .mark { box-shadow: 0 6px 14px rgba(54, 65, 224, .3); }
.flying .mark-core { opacity: 0; }
.flying .mark-end { opacity: 1; }

.text { position: absolute; left: 0; right: 0; top: calc(42% + 92px); display: grid; justify-items: center; gap: 6px; }
.word { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: .34em; text-indent: .34em; opacity: 0; animation: rise .6s .3s ease forwards; }
.sub { margin: 0; font-size: 12px; letter-spacing: .2em; text-transform: uppercase; color: #aab4ff; opacity: 0; animation: rise .6s .5s ease forwards; }

.bar { position: absolute; left: 50%; bottom: 14vh; width: 120px; height: 2px; margin-left: -60px; border-radius: 2px; background: rgba(255, 255, 255, .16); overflow: hidden; opacity: 0; animation: rise .5s .5s ease forwards; }
.fill { display: block; height: 100%; width: 100%; background: #fff; transform-origin: left; transform: scaleX(0); animation: load 1.8s .55s cubic-bezier(.4, 0, .2, 1) forwards; }

@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes load { to { transform: scaleX(1); } }
@keyframes drift { from { transform: translate(0, 0) scale(1); } to { transform: translate(6vmax, 4vmax) scale(1.15); } }
@media (prefers-reduced-motion: reduce) {
  .blob { animation: none; }
  .word, .sub, .bar { animation: none; opacity: 1; }
  .ring { animation: none; stroke-dashoffset: 0; }
  .fill { animation: none; transform: none; }
}
</style>
