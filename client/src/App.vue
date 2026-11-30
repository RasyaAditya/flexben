<script setup>
import { computed, watch } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import { api } from './api.js';
import Icon from './components/Icon.vue';
import SplashScreen from './components/SplashScreen.vue';
import ToastHost from './components/ToastHost.vue';
import { clearSession, session } from './session.js';
import { splash } from './splash.js';

const route = useRoute();
const router = useRouter();
const demo = computed(() => Boolean(session.demo));
const switchLabel = computed(() => (demo.value ? 'Switch user' : 'Sign out'));
const showChrome = computed(() => route.name !== 'login' && Boolean(session.token));
const initials = computed(() => (session.profile?.fullName || '?').split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase());

const tabs = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/registration', label: 'Registration', icon: 'clipboard' },
  { to: '/reimbursement', label: 'Reimbursement', icon: 'receipt' },
  { to: '/rules', label: 'Rules', icon: 'book' },
];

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
      <RouterLink to="/" class="brand" aria-label="Flexben, go to home">
        <span class="brand-mark">F</span>
        <span class="brand-name">Flexben</span>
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
</template>

<style>
html.splash-flying .brand-mark { opacity: 0; }
.topbar { position: sticky; top: 0; z-index: 20; background: rgba(255, 255, 255, .8); backdrop-filter: blur(14px); border-bottom: 1px solid var(--line); }
.topbar .topbar-in { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 12px; padding-bottom: 8px; }
.brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--ink); }
.brand-mark { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; background: linear-gradient(135deg, #1a20b8, #4650e6); color: #fff; font-weight: 800; font-size: 18px; box-shadow: 0 6px 14px rgba(54, 65, 224, .3); }
.brand-name { font-weight: 800; font-size: 18px; letter-spacing: -.02em; }
.who { display: flex; align-items: center; gap: 10px; min-width: 0; }
.avatar { width: 34px; height: 34px; flex: none; border-radius: 50%; display: grid; place-items: center; background: var(--blue-soft); color: var(--blue); font-weight: 800; font-size: 13px; }
.who-text { display: grid; line-height: 1.25; min-width: 0; }
.who-text strong { font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.who-text small { color: var(--muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.topbar .tabs { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 10px; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: 999px; color: var(--muted); font-weight: 600; font-size: 14px; text-decoration: none; white-space: nowrap; }
.tab:hover { background: var(--blue-soft); color: var(--blue); }
.tab.tab-on, .tab.tab-on:hover { background: #e3e6ff; color: #1f28c4; font-weight: 700; }
.container-main { width: 100%; max-width: 1040px; margin: 0 auto; padding: 0 20px; }
@media (max-width: 640px) {
  .container-main { padding: 0 14px 96px; }
  .who-text { display: none; }
  .topbar { backdrop-filter: none; background: #fff; }
  .topbar .topbar-in { padding-bottom: 12px; }
  /* Bottom tab bar, like a mobile app */
  .topbar .tabs { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; max-width: none; margin: 0; padding: 6px 8px calc(6px + env(safe-area-inset-bottom)); gap: 2px; overflow: visible; background: #fff; border-top: 1px solid var(--line); border-radius: 22px 22px 0 0; box-shadow: 0 -8px 24px rgba(40, 50, 140, .08); }
  .tab { flex: 0 0 25%; max-width: 25%; min-width: 0; box-sizing: border-box; flex-direction: column; justify-content: center; gap: 3px; padding: 7px 1px; font-size: 10.5px; border-radius: 16px; }
  .tab svg { width: 21px; height: 21px; }
}
</style>
