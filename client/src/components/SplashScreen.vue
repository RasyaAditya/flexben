<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const emit = defineEmits(['done']);
const SHOW_MS = 2000;
const FADE_MS = 450;
const leaving = ref(false);
let t1 = 0;
let t2 = 0;

function reducedMotion() {
  return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function finish() {
  if (leaving.value) return;
  leaving.value = true;
  clearTimeout(t1);
  t2 = setTimeout(() => emit('done'), FADE_MS);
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
  globalThis.removeEventListener('keydown', onKey);
});
</script>

<template>
  <div class="splash" :class="{ leaving }" role="status" aria-label="Loading Flexben" data-testid="splash" @click="finish">
    <div class="center">
      <div class="mark" aria-hidden="true">
        <svg viewBox="0 0 120 120" width="120" height="120">
          <circle class="ring-bg" cx="60" cy="60" r="52" />
          <circle class="ring" cx="60" cy="60" r="52" />
        </svg>
        <span class="mark-core">HR</span>
      </div>
      <p class="word">HRMS</p>
      <p class="sub">Flexible Benefit</p>
    </div>
    <div class="track" aria-hidden="true"><span class="fill" /></div>
    <button type="button" class="skip" @click.stop="finish">Skip</button>
  </div>
</template>

<style scoped>
.splash { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; background: radial-gradient(circle at 50% 38%, #ffffff 0%, #f1f3ff 60%, #e8ebff 100%); transition: opacity .45s ease, transform .45s ease; cursor: pointer; }
.splash.leaving { opacity: 0; transform: scale(1.02); pointer-events: none; }
.center { display: grid; justify-items: center; gap: 6px; }
.mark { position: relative; width: 120px; height: 120px; display: grid; place-items: center; animation: pop .7s cubic-bezier(.2, .8, .2, 1) both; }
.mark svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.ring-bg { fill: none; stroke: #dfe3ff; stroke-width: 5; }
.ring { fill: none; stroke: #00008f; stroke-width: 5; stroke-linecap: round; stroke-dasharray: 327; stroke-dashoffset: 327; animation: draw 1.3s .25s cubic-bezier(.4, 0, .2, 1) forwards; }
.mark-core { width: 78px; height: 78px; border-radius: 26px; display: grid; place-items: center; background: #00008f; color: #fff; font-weight: 800; font-size: 28px; letter-spacing: .02em; box-shadow: 0 14px 30px rgba(0, 0, 143, .28); }
.word { margin-top: 14px; font-size: 26px; font-weight: 800; letter-spacing: .32em; text-indent: .32em; color: #1b1f3b; animation: rise .6s .55s ease both; }
.sub { font-size: 13px; letter-spacing: .12em; text-transform: uppercase; color: #646b86; animation: rise .6s .75s ease both; }
.track { position: absolute; left: 50%; bottom: 14vh; width: 140px; height: 3px; margin-left: -70px; border-radius: 3px; background: #dfe3ff; overflow: hidden; }
.fill { display: block; height: 100%; width: 100%; background: #00008f; transform-origin: left; animation: load 1.9s .1s cubic-bezier(.4, 0, .2, 1) both; }
.skip { position: absolute; right: 18px; bottom: 18px; border: 0; background: none; color: #646b86; font-size: 13px; padding: 8px 10px; border-radius: 10px; }
.skip:hover { background: rgba(0, 0, 143, .06); }
@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes pop { from { opacity: 0; transform: scale(.82); } to { opacity: 1; transform: scale(1); } }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes load { from { transform: scaleX(0); } to { transform: scaleX(1); } }
</style>
