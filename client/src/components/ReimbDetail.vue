<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../api.js';
import { fileSize, formatDateTime, rupiah, periodLabel } from '../format.js';
import Icon from './Icon.vue';
import ModalDialog from './ModalDialog.vue';
import StatusChip from './StatusChip.vue';

const props = defineProps({ id: { type: Number, required: true } });
const emit = defineEmits(['close', 'changed']);

const item = ref(null);
const error = ref('');
const loading = ref(true);
const confirming = ref(false);
const busy = ref(false);
const downloading = ref(0);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    item.value = await api.get(`/api/reimbursements/${props.id}`);
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

async function cancel() {
  busy.value = true;
  error.value = '';
  try {
    item.value = await api.post(`/api/reimbursements/${props.id}/cancel`);
    confirming.value = false;
    emit('changed', item.value);
  } catch (e) {
    error.value = e.message;
    confirming.value = false;
  } finally {
    busy.value = false;
  }
}

async function download(file) {
  downloading.value = file.id;
  error.value = '';
  try {
    const blob = await api.blob(`/api/reimbursements/${props.id}/files/${file.id}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.originalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    error.value = e.message;
  } finally {
    downloading.value = 0;
  }
}

onMounted(load);
</script>

<template>
  <ModalDialog title="Reimbursement details" wide @close="emit('close')">
    <div v-if="loading" class="skeleton" style="height: 180px" />
    <p v-else-if="error && !item" class="banner banner-bad" role="alert"><Icon name="alert" /> {{ error }}</p>
    <template v-else-if="item">
      <div class="top">
        <div><p class="muted small">{{ item.purpose }}</p><p class="amount num" :class="{ struck: item.status !== 'RECORDED' }">{{ rupiah(item.amount) }}</p></div>
        <StatusChip :status="item.status" :label="item.statusLabel" />
      </div>
      <dl class="grid">
        <div><dt>Invoice / phone no.</dt><dd>{{ item.invoiceOrPhoneNo }}</dd></div>
        <div><dt>Submitted</dt><dd>{{ formatDateTime(item.submittedAt) }}</dd></div>
        <div><dt>Remaining limit after</dt><dd class="num">{{ rupiah(item.balanceAfter) }}</dd></div>
        <div><dt>Period</dt><dd>{{ periodLabel(item.periodYear) }}</dd></div>
        <div v-if="item.cancelledAt"><dt>Cancelled</dt><dd>{{ formatDateTime(item.cancelledAt) }}</dd></div>
        <div v-if="item.notes"><dt>Notes</dt><dd>{{ item.notes }}</dd></div>
      </dl>
      <section class="attach" aria-labelledby="att">
        <h3 id="att">Attachments</h3>
        <ul v-if="item.files.length">
          <li v-for="f in item.files" :key="f.id">
            <Icon name="clip" :size="16" /><span class="fname">{{ f.originalName }}</span><small class="muted">{{ fileSize(f.sizeBytes) }}</small>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="downloading === f.id" @click="download(f)"><Icon name="download" :size="15" />{{ downloading === f.id ? 'Downloading…' : 'Download' }}</button>
          </li>
        </ul>
        <p v-else class="muted">No attachments.</p>
      </section>
      <p v-if="error" class="banner banner-bad" role="alert" style="margin-top: 14px"><Icon name="alert" /> {{ error }}</p>
    </template>
    <template #footer>
      <template v-if="item && item.status === 'RECORDED'">
        <template v-if="confirming">
          <span class="ask">Cancel this reimbursement? Your limit will be restored.</span>
          <button type="button" class="btn btn-ghost" :disabled="busy" @click="confirming = false">No</button>
          <button type="button" class="btn btn-danger" :disabled="busy" @click="cancel">{{ busy ? 'Cancelling…' : 'Yes, cancel it' }}</button>
        </template>
        <button v-else type="button" class="btn btn-danger" @click="confirming = true">Cancel reimbursement</button>
      </template>
      <button type="button" class="btn btn-ghost" @click="emit('close')">Close</button>
    </template>
  </ModalDialog>
</template>

<style scoped>
.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
.small { font-size: 13px; font-weight: 600; }
.amount { font-size: 28px; font-weight: 800; letter-spacing: -.02em; }
.struck { text-decoration: line-through; color: var(--muted); }
.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px 20px; margin: 0; }
.grid dt { color: var(--muted); font-size: 12.5px; font-weight: 600; }
.grid dd { margin: 2px 0 0; font-weight: 600; overflow-wrap: anywhere; }
.attach { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--line); }
.attach h3 { font-size: 14px; font-weight: 800; margin-bottom: 8px; }
.attach ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.attach li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 12px; }
.fname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ask { flex: 1 1 100%; color: var(--bad); font-weight: 600; font-size: 14px; }
@media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
</style>
