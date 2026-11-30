<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../api.js';
import Icon from '../components/Icon.vue';
import StateBlock from '../components/StateBlock.vue';
import { formatDate, rupiah } from '../format.js';
import { session } from '../session.js';

const data = ref(null);
const error = ref('');
const loading = ref(true);
const myGrade = computed(() => session.profile?.grade ?? null);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    data.value = await api.get('/api/rules');
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">Flexben Rules</h1>
        <p class="page-sub">Benefit rules, leave limits and reimbursement purposes.</p>
      </div>
    </div>

    <div v-if="loading" class="skeleton" style="height: 300px; border-radius: 16px" />
    <div v-else-if="error" class="card"><StateBlock kind="error" title="Unable to load the rules" :text="error" action-label="Reload" @action="load" /></div>

    <template v-else-if="data">
      <section v-if="data.period" class="card card-pad period" aria-label="Active period">
        <div><p class="muted small">Active period</p><p class="p-title">Batch {{ data.period.batch }}</p><p class="muted">{{ formatDate(data.period.startDate) }} to {{ formatDate(data.period.endDate) }}</p></div>
        <div class="p-chips">
          <span class="chip" :class="data.period.registrationOpen ? 'chip-ok' : 'chip-muted'"><span class="dot" />Registration {{ data.period.registrationOpen ? 'open' : 'closed' }}</span>
          <span class="chip" :class="data.period.reimbursementOpen ? 'chip-ok' : 'chip-muted'"><span class="dot" />Reimbursements {{ data.period.reimbursementOpen ? 'open' : 'closed' }}</span>
        </div>
      </section>
      <p v-else class="banner banner-warn"><Icon name="info" /> There is currently no active Flexben period.</p>

      <div class="grid-2">
        <section class="card card-pad" aria-labelledby="benefit">
          <h2 id="benefit" class="card-title">Benefit types</h2>
          <ul class="plain"><li v-for="b in data.benefits" :key="b.key"><strong>{{ b.title }}</strong><p class="muted">{{ b.text }}</p></li></ul>
        </section>
        <section class="card card-pad" aria-labelledby="general">
          <h2 id="general" class="card-title">General rules</h2>
          <ul class="check"><li v-for="(r, i) in data.rules" :key="i"><Icon name="check" :size="16" /><span>{{ r }}</span></li></ul>
        </section>
      </div>

      <section class="card" aria-labelledby="grade">
        <div class="card-head"><h2 id="grade" class="card-title">Leave value and limits by grade</h2></div>
        <div class="table-wrap" style="padding-top: 8px">
          <table class="table">
            <thead><tr><th>Grade</th><th class="right">Value per day</th><th class="right">Limit &lt; 5 years</th><th class="right">Limit ≥ 5 years</th><th class="right">Limit ≥ 10 years</th></tr></thead>
            <tbody>
              <tr v-for="g in data.grades" :key="g.grade" :class="{ mine: g.grade === myGrade }">
                <td>Grade {{ g.grade }} <span v-if="g.grade === myGrade" class="chip chip-blue">You</span></td>
                <td class="right num">{{ rupiah(g.valuePerDay) }}</td>
                <td class="right num">{{ g.maxUnder5y ?? '-' }} days</td>
                <td class="right num">{{ g.maxOver5y ?? '-' }} days</td>
                <td class="right num">{{ g.maxLongService ?? '-' }} days</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card card-pad" aria-labelledby="purposes">
        <h2 id="purposes" class="card-title">Reimbursement purposes</h2>
        <div class="chips"><span v-for="p in data.purposes" :key="p.code" class="chip chip-blue">{{ p.purpose }}</span></div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.period { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; }
.small { font-size: 13px; font-weight: 600; }
.p-title { font-size: 22px; font-weight: 800; }
.p-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.plain, .check { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 14px; }
.plain p { margin-top: 2px; font-size: 14px; }
.check li { display: flex; gap: 10px; align-items: flex-start; }
.check svg { color: var(--ok); flex: none; margin-top: 3px; }
.mine td { background: #f6f7ff; font-weight: 700; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
</style>
