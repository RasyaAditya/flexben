<script setup>
import { computed, watch } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { api } from './api.js';
import HypeMark from './components/HypeMark.vue';
import Icon from './components/Icon.vue';
import SplashScreen from './components/SplashScreen.vue';
import ErrorDialog from './components/ErrorDialog.vue';
import ToastHost from './components/ToastHost.vue';
import { clearSession, session } from './session.js';
import { splash } from './splash.js';
import { features } from './features.js';

const route = useRoute();
const router = useRouter();
const demo = computed(() => Boolean(session.demo));
const switchLabel = computed(() => (demo.value ? 'Switch user' : 'Sign out'));
const showChrome = computed(() => route.name !== 'login' && Boolean(session.token));
const initials = computed(() => (session.profile?.fullName || '?').split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase());

const allTabs = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/registration', label: 'Registration', icon: 'clipboard' },
  { to: '/reimbursement', label: 'Reimbursement', icon: 'receipt' },
  { to: '/rules', label: 'Rules', icon: 'book', flag: 'rulesTab' },
];
// The Rules tab is hidden through features.js; flip the flag there to bring it back.
const tabs = allTabs.filter((t) => !t.flag || features[t.flag]);

watch(() => session.token, async (token) => {
  if (!token) return;
  try {
    session.profile = await api.get('/api/me');
  } catch {
    /* failures are handled by the page that loads its own data */
  }
}, { immediate: true });

function logout() {
  const wasDemo = demo.value;
  clearSession();
  router.replace({ name: 'login', query: wasDemo ? { switch: '1' } : {} });
}
</script>

<template>
  <SplashScreen v-if="!splash.done" @done="splash.done = true" />
  <header v-if="showChrome" class="topbar">
    <div class="container topbar-in">
      <RouterLink to="/" class="brand" aria-label="AXA HyPE Flexible Benefit, go to home">
        <HypeMark class="brand-mark" />
        <span class="brand-name">Flexible Benefit</span>
      </RouterLink>
      <div class="who" v-if="session.profile">
        <span class="avatar" aria-hidden="true">{{ initials }}</span>
        <span class="who-text">
          <strong>{{ session.profile.fullName }}</strong>
          <small>{{ session.profile.department }} · Grade {{ session.profile.grade }}</small>
        </span>
        <button type="button" class="btn btn-ghost btn-sm" @click="logout">{{ switchLabel }}</button>
      </div>
    </div>
    <nav class="container tabs" aria-label="Main menu">
      <RouterLink v-for="t in tabs" :key="t.to" :to="t.to" class="tab" active-class="tab-on" exact-active-class="tab-on">
        <Icon :name="t.icon" :size="17" />{{ t.label }}
      </RouterLink>
    </nav>
  </header>
  <main class="container-main">
    <RouterView />
  </main>
  <ToastHost />
  <ErrorDialog />
</template>

<style>
html.splash-flying .brand-mark { opacity: 0; }
.topbar { position: sticky; top: 0; z-index: 20; background: linear-gradient(120deg, #05063a 0%, #0a0f7a 60%, #1620a8 100%); color: #fff; box-shadow: 0 8px 24px rgba(5, 6, 58, .25); }
.topbar .topbar-in { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 12px; padding-bottom: 8px; }
.brand { display: flex; align-items: center; gap: 12px; text-decoration: none; color: #fff; }
.brand-mark { font-size: 14px; box-shadow: 0 6px 14px rgba(0, 0, 40, .4); }
.brand-name { font-weight: 800; font-size: 19px; letter-spacing: -.01em; color: #e8c26a; background: linear-gradient(110deg, #b8841f 0%, #d9a93a 30%, #fff3c4 46%, #f2d27a 54%, #d9a93a 70%, #b8841f 100%); background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: gold-shine 3.4s linear infinite; }
@keyframes gold-shine { from { background-position: 150% 0; } to { background-position: -100% 0; } }
@media (prefers-reduced-motion: reduce) { .brand-name { animation: none; background-position: 50% 0; } }
.who { display: flex; align-items: center; gap: 10px; min-width: 0; }
.avatar { width: 34px; height: 34px; flex: none; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .14); color: #f2d27a; font-weight: 800; font-size: 13px; }
.who-text { display: grid; line-height: 1.25; min-width: 0; }
.who-text strong { font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.who-text small { color: #b9c0ff; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.topbar .btn-ghost { color: #fff; border-color: rgba(255, 255, 255, .3); background: transparent; }
.topbar .btn-ghost:hover { background: rgba(255, 255, 255, .12); }
.topbar .tabs { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 12px; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: 999px; color: #c4caff; font-weight: 600; font-size: 14px; text-decoration: none; white-space: nowrap; }
.tab:hover { background: rgba(255, 255, 255, .1); color: #fff; }
.tab.tab-on, .tab.tab-on:hover { background: #fff; color: #00008f; font-weight: 700; }
.container-main { width: 100%; max-width: 1040px; margin: 0 auto; padding: 0 20px; }
@media (max-width: 640px) {
  .container-main { padding: 0 14px 96px; }
  .who-text { display: none; }
  .topbar .topbar-in { padding-bottom: 12px; }
  /* Bottom tab bar, like a mobile app */
  .topbar .tabs { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; max-width: none; margin: 0; padding: 6px 8px calc(6px + env(safe-area-inset-bottom)); gap: 2px; overflow: visible; background: #fff; border-top: 1px solid var(--line); border-radius: 22px 22px 0 0; box-shadow: 0 -8px 24px rgba(40, 50, 140, .08); }
  .tab { flex: 1 1 0; min-width: 0; box-sizing: border-box; flex-direction: column; justify-content: center; gap: 3px; padding: 7px 1px; font-size: 10.5px; border-radius: 16px; color: var(--muted); }
  .tab:hover { background: var(--blue-soft); color: var(--blue); }
  .tab.tab-on, .tab.tab-on:hover { background: #e3e6ff; color: #1f28c4; }
  .tab svg { width: 21px; height: 21px; }
}
</style>
