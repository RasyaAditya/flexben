<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { api } from '../api.js';
import { showErrorDialog } from '../composables/useErrorDialog.js';
import { PHONE_PATTERN, fileSize, parseDigits, rupiah, thousands } from '../format.js';
import Icon from './Icon.vue';
import ModalDialog from './ModalDialog.vue';

const props = defineProps({ ctx: { type: Object, required: true } });
const emit = defineEmits(['close', 'saved']);

const form = reactive({ purposeCode: '', invoiceOrPhoneNo: '', amountText: '' });
const files = ref([]);
const touched = ref(false);
const busy = ref(false);
const serverError = ref('');
const fileError = ref('');

const purpose = computed(() => props.ctx.purposes.find((p) => p.code === form.purposeCode) || null);
const amount = computed(() => parseDigits(form.amountText));
const remaining = computed(() => (amount.value === null ? props.ctx.balance : props.ctx.balance - amount.value));

watch(serverError, (m) => showErrorDialog(m));
watch(fileError, (m) => showErrorDialog(m, 'Invalid file'));

const needsPhone = computed(() => Boolean(purpose.value?.needsPhone));
const needsFile = computed(() => Boolean(purpose.value?.needsFile));

const errors = computed(() => {
  const e = {};
  if (!purpose.value) e.purposeCode = 'Select a reimbursement purpose';
  const number = form.invoiceOrPhoneNo.trim();
  if (!number) e.invoiceOrPhoneNo = purpose.value?.needsPhone ? 'Phone number is required' : 'Invoice number is required';
  else if (number.length > 100) e.invoiceOrPhoneNo = 'Maximum 100 characters';
  else if (purpose.value?.needsPhone && !PHONE_PATTERN.test(number)) e.invoiceOrPhoneNo = 'Invalid phone number (8 to 15 digits)';
  if (needsFile.value && files.value.length === 0) e.files = 'Attach the invoice file (PDF)';
  if (amount.value === null || amount.value <= 0) e.amount = 'Enter the amount in rupiah';
  else if (amount.value > props.ctx.balance) e.amount = `Exceeds your Flexben balance (${rupiah(props.ctx.balance)})`;
  return e;
});
const showError = (key) => touched.value && errors.value[key];

function onAmountInput(event) {
  const n = parseDigits(event.target.value);
  form.amountText = n === null ? '' : thousands(n);
}

function onPurposeChange() {
  // Gift Card takes a phone number only, so a file picked for another purpose is dropped.
  fileError.value = '';
  if (!needsFile.value) files.value = [];
}

function addFiles(event) {
  fileError.value = '';
  const picked = [...event.target.files];
  event.target.value = '';
  const next = [...files.value];
  for (const f of picked) {
    if (!f.name.toLowerCase().endsWith('.pdf')) { fileError.value = `Only PDF files are accepted: ${f.name}`; continue; }
    if (f.size > props.ctx.maxFileBytes) { fileError.value = `${f.name} is larger than ${fileSize(props.ctx.maxFileBytes)}`; continue; }
    if (next.length >= props.ctx.maxFiles) { fileError.value = `A maximum of ${props.ctx.maxFiles} attachments is allowed`; break; }
    if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
  }
  files.value = next;
}

const removeFile = (i) => { files.value = files.value.filter((_, idx) => idx !== i); fileError.value = ''; };

async function submit() {
  touched.value = true;
  serverError.value = '';
  const messages = Object.values(errors.value);
  if (messages.length > 0) {
    showErrorDialog(messages.join('\n'), 'Please check your input');
    return;
  }
  busy.value = true;
  try {
    const body = new FormData();
    body.set('data', JSON.stringify({ purposeCode: form.purposeCode, invoiceOrPhoneNo: form.invoiceOrPhoneNo.trim(), amount: amount.value }));
    (needsFile.value ? files.value : []).forEach((f) => body.append('files', f, f.name));
    emit('saved', await api.postForm('/api/reimbursements', body));
  } catch (e) {
    serverError.value = e.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <ModalDialog title="New reimbursement" @close="!busy && emit('close')">
    <form id="reimb-form" novalidate @submit.prevent="submit">
      <p class="banner banner-info"><Icon name="info" /> <span>A reimbursement is <strong>recorded immediately</strong> without approval and reduces your Flexben Balance.</span></p>

      <dl class="balance" aria-label="Flexben summary">
        <div><dt>Flexben Entitlement</dt><dd class="num">{{ rupiah(ctx.entitlement) }}</dd></div>
        <div><dt>Flexben Used</dt><dd class="num">{{ rupiah(ctx.used) }}</dd></div>
        <div class="bal-main"><dt>Flexben Balance</dt><dd class="num">{{ rupiah(ctx.balance) }}</dd></div>
      </dl>

      <div class="field">
        <label class="label" for="rf-purpose">Purpose</label>
        <select id="rf-purpose" v-model="form.purposeCode" class="select" data-autofocus :aria-invalid="Boolean(showError('purposeCode'))" @change="onPurposeChange">
          <option value="" disabled>Select a purpose…</option>
          <option v-for="p in ctx.purposes" :key="p.code" :value="p.code">{{ p.purpose }}</option>
        </select>
        <p v-if="showError('purposeCode')" class="error-text">{{ errors.purposeCode }}</p>
      </div>

      <div class="field">
        <label class="label" for="rf-number">{{ needsPhone ? 'Phone number' : 'Invoice number' }}</label>
        <input id="rf-number" v-model="form.invoiceOrPhoneNo" class="input" type="text" maxlength="100" autocomplete="off"
               :inputmode="purpose?.needsPhone ? 'tel' : 'text'" :placeholder="purpose?.needsPhone ? '08123456789' : 'e.g. INV-2026-0012'"
               :aria-invalid="Boolean(showError('invoiceOrPhoneNo'))">
        <p v-if="showError('invoiceOrPhoneNo')" class="error-text">{{ errors.invoiceOrPhoneNo }}</p>
      </div>

      <div class="field">
        <label class="label" for="rf-amount">Amount (Rp)</label>
        <input id="rf-amount" :value="form.amountText" class="input num" type="text" inputmode="numeric" autocomplete="off" placeholder="0"
               :aria-invalid="Boolean(showError('amount'))" @input="onAmountInput">
        <p v-if="showError('amount')" class="error-text">{{ errors.amount }}</p>
        <p v-else class="hint">Flexben Balance after this reimbursement: <strong class="num" :class="{ neg: remaining < 0 }">{{ rupiah(Math.max(remaining, 0)) }}</strong></p>
      </div>

      <div v-if="needsFile" class="field">
        <span class="label">Invoice file (PDF) <span class="req">required</span></span>
        <label class="drop" :class="{ bad: showError('files') }">
          <Icon name="clip" /> <span>Choose PDF files</span>
          <input type="file" accept="application/pdf,.pdf" multiple class="sr-only" data-testid="invoice-file" @change="addFiles">
        </label>
        <p class="hint">Up to {{ ctx.maxFiles }} files, {{ fileSize(ctx.maxFileBytes) }} each.</p>
        <p v-if="showError('files')" class="error-text" role="alert">{{ errors.files }}</p>
        <p v-if="fileError" class="error-text" role="alert">{{ fileError }}</p>
        <ul v-if="files.length" class="files">
          <li v-for="(f, i) in files" :key="f.name + f.size"><Icon name="clip" :size="15" /><span class="fname">{{ f.name }}</span><small class="muted">{{ fileSize(f.size) }}</small>
            <button type="button" class="rm" :aria-label="`Remove ${f.name}`" @click="removeFile(i)"><Icon name="x" :size="14" /></button></li>
        </ul>
      </div>
      <p v-else-if="needsPhone" class="hint" data-testid="gift-hint">Gift Card only needs a phone number. No attachment is required.</p>

    </form>
    <template #footer>
      <button type="button" class="btn btn-ghost" :disabled="busy" @click="emit('close')">Cancel</button>
      <button type="submit" form="reimb-form" class="btn btn-primary" :disabled="busy">{{ busy ? 'Saving…' : 'Save reimbursement' }}</button>
    </template>
  </ModalDialog>
</template>

<style scoped>
form { display: grid; gap: 16px; }
.balance { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; padding: 14px 16px; border-radius: 16px; background: #f6f7ff; border: 1px solid var(--line); }
.balance div { display: grid; gap: 2px; }
.balance dt { font-size: 12px; color: var(--muted); font-weight: 600; }
.balance dd { margin: 0; font-weight: 700; font-size: 15px; }
.balance .bal-main { grid-column: 1 / -1; padding-top: 10px; border-top: 1px dashed var(--line); }
.balance .bal-main dd { font-size: 20px; color: var(--blue); }
.req { color: var(--bad); font-size: 12px; font-weight: 600; }
.drop.bad { border-color: var(--bad); }
.neg { color: var(--bad); }
.drop { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 52px; border: 1.5px dashed #b8bfdc; border-radius: 12px; color: var(--blue); font-weight: 600; cursor: pointer; background: #fafbff; }
.drop:hover, .drop:focus-within { border-color: var(--blue); background: var(--blue-soft); }
.files { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 6px; }
.files li { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: #fff; }
.fname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rm { border: 0; background: transparent; color: var(--muted); display: grid; place-items: center; padding: 4px; border-radius: 6px; }
.rm:hover { background: var(--bad-soft); color: var(--bad); }
</style>
