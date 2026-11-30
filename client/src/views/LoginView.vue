<script setup>
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import StateBlock from '../components/StateBlock.vue';
import { isLoggedIn, setSession } from '../session.js';

const route = useRoute();
const router = useRouter();
const busy = ref(false);
const error = ref('');
const demoUsers = ref([]);
const expired = route.query.expired === '1';

async function enter(promise, demo = false) {
  busy.value = true;
  error.value = '';
  try {
    const res = await promise;
    setSession(res.sessionToken, res.expiresAt, demo);
    await router.replace({ name: 'home' });
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}

const loginDemo = (personNumber) => enter(api.post('/api/demo/login', { personNumber }), true);

/** Test mode: open the configured default employee directly, unless the user chose to switch. */
async function openDefaultDemoUser() {
  let target = null;
  try {
    target = await api.get('/api/demo/default');
  } catch {
    return false;
  }
  await loginDemo(target.personNumber);
  return true;
}

onMounted(async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : '';
  if (token) {
    await enter(api.post('/api/auth/exchange', { token }));
    return;
  }
  if (isLoggedIn()) {
    router.replace({ name: 'home' });
    return;
  }
  if (route.query.switch !== '1' && (await openDefaultDemoUser())) return;
  try {
    demoUsers.value = await api.get('/api/demo/users');
  } catch {
    demoUsers.value = [];
  }
});
</script>

<template>
  <div class="login">
    <div class="login-card card">
      <div class="login-brand">
        <span class="brand-mark">F</span>
        <h1>Flexben</h1>
      </div>

      <div v-if="busy" class="login-busy" role="status">
        <div class="skeleton" style="height: 14px; width: 60%" />
        <div class="skeleton" style="height: 14px; width: 80%" />
        <p class="muted">Preparing your Flexben data…</p>
      </div>

      <StateBlock v-else-if="error" kind="error" title="Unable to sign in" :text="error"
                  action-label="Try again" @action="router.go(0)" />

      <template v-else>
        <p v-if="expired" class="banner banner-warn" role="status">Your session has expired. Please reopen Flexben from the chatbot.</p>
        <p class="login-text">Open Flexben from the <strong>chatbot</strong> in the app to sign in automatically.</p>

        <section v-if="demoUsers.length" class="demo" aria-labelledby="demo-title">
          <h2 id="demo-title">Test mode</h2>
          <p class="muted">Choose a demo employee to try the app.</p>
          <ul>
            <li v-for="u in demoUsers" :key="u.personNumber">
              <button type="button" class="demo-user" @click="loginDemo(u.personNumber)">
                <span class="avatar">{{ u.fullName.split(' ').slice(0, 2).map((p) => p[0]).join('') }}</span>
                <span class="demo-text"><strong>{{ u.fullName }}</strong><small>{{ u.department }} · Grade {{ u.grade }}</small></span>
              </button>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.login { min-height: 100vh; display: grid; place-items: center; padding: 24px 16px; background: radial-gradient(1200px 500px at 50% -10%, #dfe2ff, transparent), var(--bg); }
.login-card { width: 100%; max-width: 440px; padding: 28px; display: grid; gap: 16px; }
.login-brand { display: flex; align-items: center; gap: 12px; }
.login-brand h1 { font-size: 24px; font-weight: 800; letter-spacing: -.02em; }
.login-brand .brand-mark { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; background: var(--blue); color: #fff; font-weight: 800; font-size: 22px; }
.login-text { color: var(--ink); }
.login-busy { display: grid; gap: 10px; padding: 8px 0; }
.demo { border-top: 1px dashed var(--line); padding-top: 16px; display: grid; gap: 6px; }
.demo h2 { font-size: 14px; font-weight: 800; }
.demo ul { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 8px; max-height: 340px; overflow-y: auto; }
.demo-user { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 12px; text-align: left; background: #fff; border: 1px solid var(--line); border-radius: 12px; }
.demo-user:hover { border-color: var(--blue); background: var(--blue-soft); }
.avatar { width: 36px; height: 36px; flex: none; border-radius: 50%; display: grid; place-items: center; background: var(--blue-soft); color: var(--blue); font-weight: 800; font-size: 13px; }
.demo-text { display: grid; line-height: 1.3; }
.demo-text small { color: var(--muted); }
</style>
