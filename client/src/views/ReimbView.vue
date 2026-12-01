<script setup>
import { RouterLink } from 'vue-router';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { api } from '../api.js';
import { useToast } from '../composables/useToast.js';
import Icon from '../components/Icon.vue';
import ReimbDetail from '../components/ReimbDetail.vue';
import ReimbForm from '../components/ReimbForm.vue';
import StateBlock from '../components/StateBlock.vue';
import StatusChip from '../components/StatusChip.vue';
import { formatDate, periodLabel, rupiah } from '../format.js';
import { showErrorDialog } from '../composables/useErrorDialog.js';

const toast = useToast();
const ctx = ref(null);
const summaryYears = ref([]);
const items = ref([]);
const loading = ref(true);
const error = ref('');
watch(error, (m) => showErrorDialog(m));
const filters = ref({ year: '', status: '', q: '' });
const search = ref('');
const showForm = ref(false);
const detailId = ref(0);
let ticket = 0;
let timer = 0;

const hasFilter = computed(() => Boolean(filters.value.year || filters.value.status || filters.value.q));

async function loadItems() {
  const mine = ++ticket;
  loading.value = true;
  error.value = '';
  try {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters.value)) if (v) params.set(k, v);
    const qs = params.toString();
    const result = await api.get(`/api/reimbursements${qs ? `?${qs}` : ''}`);
    if (mine === ticket) items.value = result;
  } catch (e) {
    if (mine === ticket) error.value = e.message;
  } finally {
    if (mine === ticket) loading.value = false;
  }
}

async function loadContext() {
  try {
    const [c, s] = await Promise.all([api.get('/api/reimbursements/context'), api.get('/api/summary')]);
    ctx.value = c;
    summaryYears.value = s.years;
  } catch (e) {
    error.value = e.message;
  }
}

watch(search, (value) => {
  clearTimeout(timer);
  timer = setTimeout(() => { filters.value = { ...filters.value, q: value.trim() }; }, 300);
});
watch(filters, loadItems, { deep: true });
onMounted(() => { loadContext(); loadItems(); });
onBeforeUnmount(() => clearTimeout(timer));

function clearFilters() {
  search.value = '';
  filters.value = { year: '', status: '', q: '' };
}

async function onSaved() {
  showForm.value = false;
  toast.success('Reimbursement recorded. Your remaining limit has been updated.');
  await Promise.all([loadContext(), loadItems()]);
}

async function onChanged() {
  toast.success('Reimbursement cancelled. Your limit has been restored.');
  await Promise.all([loadContext(), loadItems()]);
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">Reimbursement</h1>
        <p class="page-sub">Your Flexben reimbursement history.<template v-if="ctx"> Flexben Balance <strong class="num">{{ rupiah(ctx.balance) }}</strong>.</template></p>
      </div>
      <button type="button" class="btn btn-primary" :disabled="!ctx || !ctx.canSubmit || ctx.balance <= 0" @click="showForm = true"><Icon name="plus" /> New reimbursement</button>
    </div>

    <p v-if="ctx && !ctx.canSubmit" class="banner banner-warn" role="status">
      <Icon name="info" /> <span>{{ ctx.blockedReason }}</span>
      <RouterLink v-if="ctx.registered === false" class="btn-link banner-link" to="/registration">Go to Registration</RouterLink>
    </p>
    <p v-else-if="ctx && ctx.balance <= 0" class="banner banner-info" role="status"><Icon name="info" /> Your remaining limit is Rp 0, so you cannot submit a reimbursement. Add balance through Registration.</p>

    <section class="card">
      <div class="filters">
        <label class="search"><span class="sr-only">Search</span><Icon name="search" :size="17" />
          <input v-model="search" class="input" type="search" placeholder="Search purpose or invoice number" autocomplete="off"></label>
        <select v-model="filters.year" class="select" aria-label="Filter by period">
          <option value="">All periods</option>
          <option v-for="y in summaryYears" :key="y" :value="y">{{ periodLabel(y) }}</option>
        </select>
        <select v-model="filters.status" class="select" aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="RECORDED">Recorded</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      <div v-if="loading && !items.length" class="rows-skel"><div v-for="n in 4" :key="n" class="skeleton" style="height: 54px" /></div>
      <StateBlock v-else-if="error" kind="error" title="Unable to load your history" :text="error" action-label="Reload" @action="loadItems" />
      <StateBlock v-else-if="!items.length && hasFilter" title="No results" text="No reimbursements match your filters." action-label="Clear filters" @action="clearFilters" />
      <StateBlock v-else-if="!items.length" title="No reimbursements yet" text="The reimbursements you submit will appear here." />
      <div v-else class="list" :class="{ 'is-loading': loading }">
        <div class="list-head" aria-hidden="true"><span>Date</span><span>Purpose</span><span>Invoice / phone no.</span><span class="right">Amount</span><span>Status</span></div>
        <button v-for="r in items" :key="r.id" type="button" class="row" @click="detailId = r.id">
          <span class="c-date">{{ formatDate(r.submittedAt) }}</span>
          <span class="c-purpose"><strong>{{ r.purpose }}</strong><small v-if="r.fileCount" class="muted"><Icon name="clip" :size="12" /> {{ r.fileCount }} attachment{{ r.fileCount > 1 ? 's' : '' }}</small></span>
          <span class="c-no">{{ r.invoiceOrPhoneNo }}</span>
          <span class="c-amt num right" :class="{ struck: r.status !== 'RECORDED' }">{{ rupiah(r.amount) }}</span>
          <span class="c-status"><StatusChip :status="r.status" :label="r.statusLabel" /></span>
        </button>
      </div>
    </section>

    <ReimbForm v-if="showForm && ctx" :ctx="ctx" @close="showForm = false" @saved="onSaved" />
    <ReimbDetail v-if="detailId" :id="detailId" @close="detailId = 0" @changed="onChanged" />
  </div>
</template>

<style scoped>
.filters { display: grid; grid-template-columns: 1fr 160px 170px; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--line); }
.search { position: relative; display: block; }
.search svg { position: absolute; left: 14px; top: 13px; color: var(--muted); pointer-events: none; }
.search .input { padding-left: 42px; }
.rows-skel { display: grid; gap: 10px; padding: 20px; }
.list { display: grid; transition: opacity .15s; }
.list.is-loading { opacity: .6; }
.list-head, .row { display: grid; grid-template-columns: 110px 1.4fr 1.1fr 130px 120px; gap: 14px; align-items: center; padding: 13px 20px; text-align: left; }
.list-head { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; font-weight: 700; color: var(--muted); border-bottom: 1px solid var(--line); }
.row { width: 100%; border: 0; border-bottom: 1px solid #f0f1f7; background: #fff; }
.row:last-child { border-bottom: 0; border-radius: 0 0 var(--radius) var(--radius); }
.row:hover { background: #f8f9ff; }
.c-purpose { display: grid; min-width: 0; }
.c-purpose strong, .c-no { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.c-purpose small { display: inline-flex; align-items: center; gap: 4px; }
.c-amt { font-weight: 700; }
.struck { text-decoration: line-through; color: var(--muted); }
@media (max-width: 760px) {
  .filters { grid-template-columns: 1fr 1fr; }
  .search { grid-column: 1 / -1; }
  .list-head { display: none; }
  .row { grid-template-columns: 1fr auto; grid-template-areas: 'purpose amt' 'date status' 'no no'; gap: 6px 12px; padding: 14px 16px; }
  .c-purpose { grid-area: purpose; }
  .c-amt { grid-area: amt; }
  .c-date { grid-area: date; color: var(--muted); font-size: 13px; }
  .c-status { grid-area: status; justify-self: end; }
  .c-no { grid-area: no; color: var(--muted); font-size: 13px; }
}
</style>
