<script setup>
import Icon from './Icon.vue';
defineProps({
  kind: { type: String, default: 'empty' }, // empty | error
  title: { type: String, required: true },
  text: { type: String, default: '' },
  actionLabel: { type: String, default: '' },
});
defineEmits(['action']);
</script>

<template>
  <div class="state" :class="`state-${kind}`" :role="kind === 'error' ? 'alert' : undefined">
    <div class="state-icon"><Icon :name="kind === 'error' ? 'alert' : 'gift'" :size="26" /></div>
    <h3>{{ title }}</h3>
    <p v-if="text">{{ text }}</p>
    <button v-if="actionLabel" type="button" class="btn btn-ghost btn-sm" @click="$emit('action')">
      <Icon v-if="kind === 'error'" name="refresh" :size="15" />{{ actionLabel }}
    </button>
  </div>
</template>

<style scoped>
.state { display: grid; justify-items: center; gap: 8px; padding: 40px 20px; text-align: center; }
.state-icon { width: 56px; height: 56px; border-radius: 18px; display: grid; place-items: center; background: var(--blue-soft); color: var(--blue); }
.state-error .state-icon { background: var(--bad-soft); color: var(--bad); }
.state h3 { font-size: 16px; font-weight: 700; }
.state p { color: var(--muted); max-width: 380px; }
.state .btn { margin-top: 6px; }
</style>
