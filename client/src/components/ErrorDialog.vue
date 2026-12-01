<script setup>
import { closeErrorDialog, errorDialog } from '../composables/useErrorDialog.js';
import Icon from './Icon.vue';
import ModalDialog from './ModalDialog.vue';
</script>

<template>
  <ModalDialog v-if="errorDialog.open" center :title="errorDialog.title" @close="closeErrorDialog">
    <div class="err" role="alert" data-testid="error-dialog">
      <span class="err-ico"><Icon name="alert" :size="26" /></span>
      <p class="err-msg">{{ errorDialog.message }}</p>
    </div>
    <template #footer>
      <button type="button" class="btn btn-primary" data-autofocus data-testid="error-ok" @click="closeErrorDialog">OK</button>
    </template>
  </ModalDialog>
</template>

<style scoped>
.err { display: flex; gap: 14px; align-items: flex-start; }
.err-ico { flex: none; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; background: var(--bad-soft); color: var(--bad); }
.err-msg { margin: 0; white-space: pre-line; padding-top: 4px; font-size: 15px; line-height: 1.5; overflow-wrap: anywhere; }
</style>
