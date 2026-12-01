<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { api } from '../api.js';
import { useToast } from '../composables/useToast.js';
import Icon from '../components/Icon.vue';
import ModalDialog from '../components/ModalDialog.vue';
import StateBlock from '../components/StateBlock.vue';
import StatusChip from '../components/StatusChip.vue';
import { benefitSummary, formatDate, periodLabel, rupiah } from '../format.js';
import { features } from '../features.js';
import { showErrorDialog } from '../composables/useErrorDialog.js';

const toast = useToast();
const ctx = ref(null);
const history = ref([]);
const loading = ref(true);
const error = ref('');
watch(error, (m) => showErrorDialog(m));
const busy = ref(false);
const serverError = ref('');
watch(serverError, (m) => showErrorDialog(m));
const touched = ref(false);
const confirming = ref(false);
const canCancel = features.registrationCancel;
const cancelling = ref(0);
const cancelTarget = ref(null);

const form = reactive({ leave: false, daysLeave: '', longLeave: false, daysLongLeave: '', medical: false, termlife: false });

const toInt = (v) => (/^\d+$/.test(String(v).trim()) ? Number(v) : null);
const leaveLeft = computed(() => (ctx.value?.annualLimit == null ? null : Math.max(ctx.value.annualLimit - ctx.value.usedLeaveDays, 0)));
const perDay = computed(() => ctx.value?.leaveValuePerDay ?? 0);

const estimate = computed(() => {
  const c = ctx.value;
  if (!c) return 0;
  let total = 0;
  if (form.leave) total += (toInt(form.daysLeave) || 0) * perDay.value;
  if (form.longLeave) total += (toInt(form.daysLongLeave) || 0) * perDay.value;
  if (form.medical) total += c.medicalAmount;
  if (form.termlife) total += c.termlifeAmount;
  return total;
});

const errors = computed(() => {
  const c = ctx.value;
  const e = {};
  if (!c) return e;
  if (!form.leave && !form.longLeave && !form.medical && !form.termlife) e.selection = 'Select at least one benefit';
  if (form.leave) {
    const d = toInt(form.daysLeave);
    if (!d || d <= 0) e.daysLeave = 'Enter the number of days (a whole number greater than 0)';
    else if (c.limitEnabled && leaveLeft.value !== null && d > leaveLeft.value) e.daysLeave = `Exceeds your remaining leave limit (${leaveLeft.value} days)`;
    else if (c.limitEnabled && leaveLeft.value === null) e.daysLeave = 'The leave limit for your grade has not been set, please contact HR';
  }
  if (form.longLeave) {
    const d = toInt(form.daysLongLeave);
    if (!d || d <= 0) e.daysLongLeave = 'Enter the number of days (a whole number greater than 0)';
    else if (d > c.specialRemaining) e.daysLongLeave = `Exceeds the remaining quota (${c.specialRemaining} days)`;
  }
  return e;
});
const showError = (k) => touched.value && errors.value[k];

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [c, h] = await Promise.all([api.get('/api/registrations/context'), api.get('/api/registrations')]);
    ctx.value = c;
    history.value = h;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

function reset() {
  Object.assign(form, { leave: false, daysLeave: '', longLeave: false, daysLongLeave: '', medical: false, termlife: false });
  touched.value = false;
}

function review() {
  touched.value = true;
  serverError.value = '';
  const messages = Object.values(errors.value);
  if (messages.length === 0) confirming.value = true;
  else showErrorDialog(messages.join('\n'), 'Please check your input');
}

async function submit() {
  busy.value = true;
  serverError.value = '';
  try {
    await api.post('/api/registrations', {
      leave: form.leave, daysLeave: toInt(form.daysLeave) || 0,
      longLeave: form.longLeave, daysLongLeave: toInt(form.daysLongLeave) || 0,
      medical: form.medical, termlife: form.termlife,
    });
    confirming.value = false;
    reset();
    toast.success('Registration saved. Your Flexben balance is now available.');
    await load();
  } catch (e) {
    confirming.value = false;
    serverError.value = e.message;
  } finally {
    busy.value = false;
  }
}

async function doCancel() {
  const target = cancelTarget.value;
  cancelling.value = target.id;
  try {
    await api.post(`/api/registrations/${target.id}/cancel`);
    cancelTarget.value = null;
    toast.success('Registration cancelled.');
    await load();
  } catch (e) {
    cancelTarget.value = null;
    toast.error(e.message);
  } finally {
    cancelling.value = 0;
  }
}

onMounted(load);
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">Registration</h1>
        <p class="page-sub">Register the benefits you want for this period. No approval needed: your Flexben balance is available right after you submit.</p>
      </div>
    </div>

    <div v-if="loading && !ctx" class="skeleton" style="height: 320px; border-radius: 16px" />
    <div v-else-if="error && !ctx" class="card"><StateBlock kind="error" title="Unable to load the form" :text="error" action-label="Reload" @action="load" /></div>

    <template v-else-if="ctx">
      <p v-if="!ctx.canRegister" class="banner banner-warn" role="status"><Icon name="info" /> {{ ctx.blockedReason }}</p>

      <section class="card form-card" aria-labelledby="choose">
        <h2 id="choose" class="card-title">Choose benefits</h2>
        <p v-if="errors.selection && touched" class="error-text" role="alert">{{ errors.selection }}</p>

        <fieldset class="benefits" :disabled="!ctx.canRegister || busy">
          <legend class="sr-only">Benefit</legend>

          <div class="benefit" :class="{ on: form.leave }">
            <label class="b-head"><input v-model="form.leave" type="checkbox"><span class="b-ico b-ico--leave"><Icon name="calendar" :size="20" /></span><span><strong>Annual Leave</strong><small>{{ rupiah(perDay) }} per day · remaining leave limit {{ leaveLeft === null ? '-' : `${leaveLeft} days` }}</small></span></label>
            <div v-if="form.leave" class="b-body">
              <label class="sr-only" for="days-leave">Number of Annual Leave days</label>
              <input id="days-leave" v-model="form.daysLeave" class="input days" type="text" inputmode="numeric" placeholder="Days" :aria-invalid="Boolean(showError('daysLeave'))">
              <span class="muted num">= {{ rupiah((toInt(form.daysLeave) || 0) * perDay) }}</span>
              <p v-if="showError('daysLeave')" class="error-text">{{ errors.daysLeave }}</p>
            </div>
          </div>

          <div class="benefit" :class="{ on: form.longLeave, off: !ctx.specialEligible }">
            <label class="b-head"><input v-model="form.longLeave" type="checkbox" :disabled="!ctx.specialEligible"><span class="b-ico b-ico--star"><Icon name="star" :size="20" /></span><span><strong>Special Reward Leave</strong>
              <small v-if="ctx.specialEligible">{{ rupiah(perDay) }} per day · remaining quota {{ ctx.specialRemaining }} days</small>
              <small v-else>Not available for you (FTE only, 5 to 8 years of service)</small></span></label>
            <div v-if="form.longLeave" class="b-body">
              <label class="sr-only" for="days-long">Number of Special Reward Leave days</label>
              <input id="days-long" v-model="form.daysLongLeave" class="input days" type="text" inputmode="numeric" placeholder="Days" :aria-invalid="Boolean(showError('daysLongLeave'))">
              <span class="muted num">= {{ rupiah((toInt(form.daysLongLeave) || 0) * perDay) }}</span>
              <p v-if="showError('daysLongLeave')" class="error-text">{{ errors.daysLongLeave }}</p>
            </div>
          </div>

          <div class="benefit" :class="{ on: form.medical, off: ctx.medicalAmount <= 0 }">
            <label class="b-head"><input v-model="form.medical" type="checkbox" :disabled="ctx.medicalAmount <= 0"><span class="b-ico b-ico--med"><Icon name="heart" :size="20" /></span><span><strong>Medical</strong><small>{{ ctx.medicalAmount > 0 ? rupiah(ctx.medicalAmount) : 'Not available for your profile' }}</small></span></label>
          </div>

          <div class="benefit" :class="{ on: form.termlife, off: ctx.termlifeAmount <= 0 }">
            <label class="b-head"><input v-model="form.termlife" type="checkbox" :disabled="ctx.termlifeAmount <= 0"><span class="b-ico b-ico--life"><Icon name="shield" :size="20" /></span><span><strong>Termlife</strong><small>{{ ctx.termlifeAmount > 0 ? rupiah(ctx.termlifeAmount) : 'Not available for your profile' }}</small></span></label>
          </div>
        </fieldset>

        <div class="total"><span>Flexben balance</span><strong class="num">{{ rupiah(estimate) }}</strong></div>
        <div class="submit-row"><button type="button" class="btn btn-primary" :disabled="!ctx.canRegister || busy" @click="review">Submit registration</button></div>
      </section>

      <section class="card" aria-labelledby="history">
        <div class="card-head"><h2 id="history" class="card-title">Registration history</h2></div>
        <StateBlock v-if="!history.length" title="No registration yet" text="Your registrations will appear here." />
        <ul v-else class="hist">
          <li v-for="r in history" :key="r.id">
            <div class="h-main">
              <strong>{{ benefitSummary(r) }}</strong>
              <small class="muted">{{ formatDate(r.registeredAt) }} · Batch {{ r.batch }} · {{ periodLabel(r.periodYear) }}</small>
            </div>
            <div class="h-side">
              <span class="num" :class="{ struck: r.status !== 'ACTIVE' }"><strong>{{ rupiah(r.total) }}</strong></span>
              <StatusChip :status="r.status" :label="r.statusLabel" />
              <button v-if="canCancel && r.status === 'ACTIVE' && r.canCancel" type="button" class="btn btn-danger btn-sm" :disabled="cancelling === r.id" @click="cancelTarget = r">Cancel</button>
              <small v-else-if="canCancel && r.status === 'ACTIVE'" class="muted">Limit already used</small>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <ModalDialog v-if="confirming" title="Submit registration?" @close="!busy && (confirming = false)">
      <p>Your Flexben balance will be <strong class="num">{{ rupiah(estimate) }}</strong> and available immediately.<template v-if="canCancel"> You can cancel the registration as long as its balance has not been used by reimbursements.</template></p>
      <template #footer>
        <button type="button" class="btn btn-ghost" :disabled="busy" data-autofocus @click="confirming = false">Review again</button>
        <button type="button" class="btn btn-primary" :disabled="busy" @click="submit">{{ busy ? 'Submitting…' : 'Yes, register' }}</button>
      </template>
    </ModalDialog>

    <ModalDialog v-if="cancelTarget" title="Cancel registration?" @close="cancelTarget = null">
      <p>Registration <strong>{{ benefitSummary(cancelTarget) }}</strong> ({{ rupiah(cancelTarget.total) }}) will be cancelled and your balance will decrease by that amount.</p>
      <template #footer>
        <button type="button" class="btn btn-ghost" data-autofocus @click="cancelTarget = null">No</button>
        <button type="button" class="btn btn-danger" :disabled="cancelling === cancelTarget.id" @click="doCancel">Yes, cancel it</button>
      </template>
    </ModalDialog>
  </div>
</template>

<style scoped>
.form-card { padding: 22px; display: grid; gap: 16px; }
.benefits { border: 0; padding: 0; margin: 0; display: grid; gap: 10px; min-width: 0; }
.benefit { border: 1.5px solid var(--line); border-radius: 18px; padding: 14px 16px; transition: border-color .15s, background .15s; background: #fff; }
.benefit.on { border-color: #b9c0ff; background: #f5f6ff; box-shadow: 0 6px 18px rgba(60, 70, 200, .08); }
.benefit.off { opacity: .6; background: #fafafc; }
.b-head { display: flex; gap: 14px; align-items: flex-start; cursor: pointer; }
.b-head input { width: 20px; height: 20px; margin-top: 10px; accent-color: var(--blue); flex: none; }
.b-head > span:not(.b-ico) { display: grid; gap: 2px; }
.b-ico { width: 40px; height: 40px; border-radius: 13px; display: grid; place-items: center; flex: none; }
.b-ico--leave { background: #e6ecff; color: #2b36d9; }
.b-ico--star { background: #fff3d6; color: #b7791f; }
.b-ico--med { background: #ffe8ee; color: #d6336c; }
.b-ico--life { background: #e0f5ec; color: #0b7a4b; }
.b-head small { color: var(--muted); font-size: 13px; }
.b-body { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 12px 0 0 74px; }
.b-body .error-text { flex: 1 1 100%; }
.days { width: 110px; }
.total { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-radius: 14px; background: var(--blue-soft); }
.total strong { font-size: 22px; color: var(--blue); }
.submit-row { display: flex; justify-content: flex-end; }
.hist { list-style: none; margin: 8px 0 0; padding: 0 20px 8px; }
.hist li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px 16px; padding: 14px 0; border-bottom: 1px solid #f0f1f7; }
.hist li:last-child { border-bottom: 0; }
.h-main { display: grid; min-width: 0; }
.h-side { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.struck { text-decoration: line-through; color: var(--muted); }
</style>
