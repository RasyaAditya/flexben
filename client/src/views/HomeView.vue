<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api.js';
import GuidelineFaq from '../components/GuidelineFaq.vue';
import Icon from '../components/Icon.vue';
import StateBlock from '../components/StateBlock.vue';
import StatusChip from '../components/StatusChip.vue';
import { formatDate, periodLabel, rupiah } from '../format.js';
import { session } from '../session.js';

const loading = ref(true);
const error = ref('');
const data = ref(null);
const year = ref(null);
let ticket = 0;

const firstName = computed(() => (session.profile?.fullName || '').split(/\s+/)[0]);
const period = computed(() => session.profile?.period || null);
const totals = computed(() => {
  const rows = data.value?.rows || [];
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  return { annualLeave: sum('annualLeave'), specialReward: sum('specialReward'), medical: sum('medical'), termlife: sum('termlife'), total: sum('total') };
});

async function load(y) {
  const mine = ++ticket;
  loading.value = true;
  error.value = '';
  try {
    const [me, summary] = await Promise.all([api.get('/api/me'), api.get(`/api/summary${y ? `?year=${y}` : ''}`)]);
    if (mine !== ticket) return;
    session.profile = me;
    data.value = summary;
    year.value = summary.year;
  } catch (e) {
    if (mine === ticket) error.value = e.message;
  } finally {
    if (mine === ticket) loading.value = false;
  }
}

onMounted(() => load());
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">Hello, {{ firstName || 'there' }}</h1>
        <p class="page-sub">Your Flexben balance and reimbursement summary.</p>
      </div>
      <label v-if="data && data.years.length > 1" class="year-pick">
        <span class="sr-only">Period</span>
        <select class="select" :value="year" aria-label="Select period" @change="load(Number($event.target.value))">
          <option v-for="y in data.years" :key="y" :value="y">{{ periodLabel(y) }}</option>
        </select>
      </label>
    </div>

    <template v-if="loading && !data">
      <div class="skeleton" style="height: 210px; border-radius: 26px" />
      <div class="grid-3"><div v-for="n in 3" :key="n" class="skeleton" style="height: 92px; border-radius: 18px" /></div>
      <div class="skeleton" style="height: 220px; border-radius: 22px" />
    </template>

    <div v-else-if="error && !data" class="card"><StateBlock kind="error" title="Unable to load your data" :text="error" action-label="Reload" @action="load(year)" /></div>

    <template v-else-if="data">
      <p v-if="error" class="banner banner-bad" role="alert"><Icon name="alert" /> {{ error }}</p>

      <section v-if="!data.registered" class="welcome" aria-labelledby="welcome-title">
        <div class="welcome-top">
          <span class="welcome-ico"><Icon name="gift" :size="26" /></span>
          <div>
            <h2 id="welcome-title" class="welcome-title">Welcome to Flexben</h2>
            <p class="welcome-text">You have not registered for {{ periodLabel(data.year) }} yet, so there is no balance or reimbursement to show. Register your benefits to get started.</p>
          </div>
        </div>
        <ol class="steps">
          <li><span class="step-no">1</span><div><strong>Register</strong><small>Choose your benefits</small></div></li>
          <li><span class="step-no">2</span><div><strong>Get your balance</strong><small>Available right away</small></div></li>
          <li><span class="step-no">3</span><div><strong>Reimburse</strong><small>Submit your claims</small></div></li>
        </ol>
        <RouterLink class="btn btn-primary welcome-cta" to="/registration"><Icon name="clipboard" /> Start Registration</RouterLink>
      </section>

      <section v-if="data.registered" class="hero" :class="{ 'is-loading': loading }" aria-labelledby="hero-title">
        <div class="hero-top">
          <div>
            <p id="hero-title" class="hero-label">Flexben Balance · {{ periodLabel(data.year) }}</p>
            <p class="hero-amount num" data-testid="balance">{{ rupiah(data.balance) }}</p>
          </div>
          <span v-if="period" class="hero-chip">Batch {{ period.batch }} · {{ period.registrationOpen || period.reimbursementOpen ? 'Period open' : 'Period closed' }}</span>
        </div>
        <nav class="quick" aria-label="Quick actions">
          <RouterLink class="qa" to="/reimbursement"><span class="qa-ico"><Icon name="receipt" :size="22" /></span><span>Reimburse</span></RouterLink>
          <RouterLink class="qa" to="/registration"><span class="qa-ico"><Icon name="clipboard" :size="22" /></span><span>Registration</span></RouterLink>
          <RouterLink class="qa" to="/reimbursement"><span class="qa-ico"><Icon name="history" :size="22" /></span><span>History</span></RouterLink>
          <a class="qa" href="#guideline"><span class="qa-ico"><Icon name="help" :size="22" /></span><span>Guide &amp; FAQ</span></a>
        </nav>
      </section>

      <div v-if="data.registered" class="grid-3 stat-row">
        <div class="card stat"><span class="stat-ico"><Icon name="wallet" /></span><div><p class="stat-label">Flexben Entitlement</p><p class="stat-val num">{{ rupiah(data.entitlement) }}</p></div></div>
        <div class="card stat"><span class="stat-ico stat-ico--pink"><Icon name="receipt" /></span><div><p class="stat-label">Flexben Used</p><p class="stat-val num">{{ rupiah(data.used) }}</p></div></div>
        <div class="card stat"><span class="stat-ico stat-ico--green"><Icon name="check" /></span><div><p class="stat-label">Recorded reimbursements</p><p class="stat-val num">{{ data.reimbursementCount }}</p></div></div>
      </div>

      <GuidelineFaq />

      <section v-if="session.profile" class="card profile" aria-labelledby="profile-title">
        <div class="card-head"><h2 id="profile-title" class="card-title">My Flexben profile</h2></div>
        <dl class="profile-grid">
          <div><dt>Worker status</dt><dd>{{ session.profile.workerStatus }}</dd></div>
          <div><dt>Grade</dt><dd>{{ session.profile.grade }}</dd></div>
          <div><dt>Marital status</dt><dd>{{ session.profile.maritalLabel }}</dd></div>
          <div v-if="period"><dt>Flexben period</dt><dd>{{ formatDate(period.startDate) }} – {{ formatDate(period.endDate) }}</dd></div>
        </dl>
      </section>

      <template v-if="data.registered">
        <section class="card" aria-labelledby="breakdown">
          <div class="card-head"><h2 id="breakdown" class="card-title">Balance breakdown</h2></div>
          <div class="table-wrap" style="padding-top: 8px">
            <table class="table">
              <thead><tr><th>Batch</th><th class="right">Annual Leave</th><th class="right">Special Reward</th><th class="right">Medical</th><th class="right">Termlife</th><th class="right">Total</th></tr></thead>
              <tbody>
                <tr v-for="r in data.rows" :key="r.id">
                  <td>Batch {{ r.batch }}<br><small class="muted">{{ formatDate(r.createdAt) }}</small></td>
                  <td class="right num">{{ rupiah(r.annualLeave) }}</td>
                  <td class="right num">{{ rupiah(r.specialReward) }}</td>
                  <td class="right num">{{ rupiah(r.medical) }}</td>
                  <td class="right num">{{ rupiah(r.termlife) }}</td>
                  <td class="right num"><strong>{{ rupiah(r.total) }}</strong></td>
                </tr>
              </tbody>
              <tfoot v-if="data.rows.length > 1">
                <tr><td>Total</td><td class="right num">{{ rupiah(totals.annualLeave) }}</td><td class="right num">{{ rupiah(totals.specialReward) }}</td><td class="right num">{{ rupiah(totals.medical) }}</td><td class="right num">{{ rupiah(totals.termlife) }}</td><td class="right num">{{ rupiah(totals.total) }}</td></tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section class="card" aria-labelledby="latest">
          <div class="card-head"><h2 id="latest" class="card-title">Latest reimbursements</h2><RouterLink class="btn-link" to="/reimbursement">View all</RouterLink></div>
          <ul v-if="data.recent.length" class="recent">
            <li v-for="r in data.recent" :key="r.id">
              <div class="recent-main"><strong>{{ r.purpose }}</strong><small class="muted">{{ formatDate(r.submittedAt) }} · {{ r.invoiceOrPhoneNo }}</small></div>
              <div class="recent-side"><span class="num" :class="{ struck: r.status !== 'RECORDED' }">{{ rupiah(r.amount) }}</span><StatusChip :status="r.status" :label="r.statusLabel" /></div>
            </li>
          </ul>
          <StateBlock v-else title="No reimbursements yet" text="The reimbursements you submit will appear here." />
        </section>
      </template>
    </template>
  </div>
</template>

<style scoped>
.year-pick { width: 160px; }
.hero { position: relative; overflow: hidden; padding: 26px; border-radius: 28px; color: #fff; display: grid; gap: 22px; background: radial-gradient(120% 140% at 100% 0%, #5a63ff 0%, rgba(90, 99, 255, 0) 55%), linear-gradient(135deg, #0a0f9c 0%, #2330cf 60%, #3f4cf0 100%); box-shadow: 0 20px 44px rgba(40, 50, 200, .3); transition: opacity .2s; }
.hero::before { content: ''; position: absolute; inset: auto -40px -90px auto; width: 260px; height: 260px; border-radius: 50%; border: 36px solid rgba(255, 215, 120, .16); }
.hero::after { content: ''; position: absolute; right: -60px; top: -70px; width: 220px; height: 220px; border-radius: 50%; background: rgba(255, 255, 255, .12); }
.hero > * { position: relative; z-index: 1; }
.hero.is-loading { opacity: .65; }
.hero-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; }
.hero-label { opacity: .88; font-weight: 600; font-size: 14px; letter-spacing: .01em; }
.hero-amount { font-size: clamp(30px, 6vw, 44px); font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }
.hero-chip { background: rgba(255, 255, 255, .18); padding: 5px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 700; }
.quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.qa { display: grid; justify-items: center; gap: 7px; padding: 12px 6px; border-radius: 18px; background: rgba(255, 255, 255, .12); color: #fff; text-decoration: none; font-size: 12.5px; font-weight: 700; text-align: center; transition: background .15s, transform .1s; }
.qa:hover { background: rgba(255, 255, 255, .2); }
.qa:active { transform: scale(.97); }
.qa-ico { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .95); color: #1f28c4; }
.stat { display: flex; align-items: center; gap: 14px; padding: 18px; }
.stat-ico { width: 46px; height: 46px; border-radius: 15px; display: grid; place-items: center; background: #e6ecff; color: #2b36d9; flex: none; }
.stat-ico--pink { background: #ffe8ee; color: #d6336c; }
.stat-ico--green { background: #e0f5ec; color: #0b7a4b; }
.welcome { padding: 28px; border-radius: 26px; display: grid; gap: 22px; background: linear-gradient(135deg, #f3f4ff 0%, #ffffff 60%); border: 1px solid #e4e7ff; box-shadow: 0 14px 36px rgba(60, 70, 200, .08); }
.welcome-top { display: flex; gap: 16px; align-items: flex-start; }
.welcome-ico { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; flex: none; background: #e6ecff; color: #2b36d9; }
.welcome-title { font-size: 22px; font-weight: 800; letter-spacing: -.02em; }
.welcome-text { color: var(--muted); margin-top: 4px; max-width: 560px; }
.steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.steps li { display: flex; gap: 12px; align-items: center; padding: 14px; border-radius: 18px; background: #fff; border: 1px solid #eceefb; }
.steps small { display: block; color: var(--muted); font-size: 12.5px; }
.step-no { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; flex: none; background: #2b36d9; color: #fff; font-weight: 800; font-size: 13px; }
.welcome-cta { justify-self: start; }
@media (max-width: 640px) { .steps { grid-template-columns: minmax(0, 1fr); } .welcome { padding: 20px 18px; border-radius: 22px; } }
.stat-label { color: var(--muted); font-size: 13px; font-weight: 600; }
.stat-val { font-size: 19px; font-weight: 800; letter-spacing: -.01em; }
.recent { list-style: none; margin: 8px 0 0; padding: 0 20px 8px; }
.recent li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid #f0f1f7; }
.recent li:last-child { border-bottom: 0; }
.recent-main { display: grid; min-width: 0; }
.recent-main strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.recent-side { display: grid; justify-items: end; gap: 4px; font-weight: 700; }
.struck { text-decoration: line-through; color: var(--muted); }
.actions { display: flex; flex-wrap: wrap; gap: 12px; }
.center-btn { display: flex; justify-content: center; padding-bottom: 28px; }
@media (max-width: 560px) {
  .hero { padding: 20px 18px; border-radius: 20px; }
  .hero-amount { font-size: 32px; }
  .stat-row { grid-template-columns: minmax(0, 1fr) !important; gap: 10px !important; }
  .stat { padding: 12px 14px; gap: 12px; }
  .stat-ico { width: 38px; height: 38px; border-radius: 12px; }
  .stat-label { font-size: 12px; }
  .stat-val { font-size: 17px; }
}
.profile-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; padding: 12px 20px 20px; margin: 0; }
.profile-grid dt { color: var(--muted); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
.profile-grid dd { margin: 4px 0 0; font-weight: 700; }
@media (max-width: 860px) { .profile-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
