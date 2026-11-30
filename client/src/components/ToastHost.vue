<script setup>
import { toasts, useToast } from '../composables/useToast.js';
import Icon from './Icon.vue';
const { dismiss } = useToast();
</script>

<template>
  <div class="toast-host" aria-live="polite" aria-atomic="false">
    <div v-for="t in toasts" :key="t.id" class="toast" :class="`toast-${t.tone}`" role="status">
      <Icon :name="t.tone === 'ok' ? 'check' : 'alert'" :size="18" />
      <span>{{ t.message }}</span>
      <button type="button" aria-label="Dismiss notification" @click="dismiss(t.id)"><Icon name="x" :size="14" /></button>
    </div>
  </div>
</template>

<style scoped>
.toast-host { position: fixed; z-index: 80; right: 16px; bottom: 16px; display: grid; gap: 10px; width: min(380px, calc(100vw - 32px)); }
.toast { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; background: #14183f; color: #fff; box-shadow: 0 12px 30px rgba(10, 12, 50, .3); animation: slide .2s ease; font-size: 14px; }
.toast span { flex: 1; }
.toast-ok svg:first-child { color: #5fe0a5; }
.toast-bad { background: #7a1b13; }
.toast button { border: 0; background: transparent; color: inherit; opacity: .7; display: grid; place-items: center; padding: 4px; }
.toast button:hover { opacity: 1; }
@keyframes slide { from { opacity: 0; transform: translateY(8px); } }
</style>
