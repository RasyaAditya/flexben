<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({
  title: { type: String, required: true },
  wide: { type: Boolean, default: false },
  closable: { type: Boolean, default: true },
  center: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);
const panel = ref(null);
let previous = null;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])';

function onKey(e) {
  // With stacked dialogs (e.g. an error popup over a form) only the top one reacts to the keyboard.
  const all = document.querySelectorAll('.modal');
  if (panel.value && all.length > 0 && all[all.length - 1] !== panel.value) return;
  if (e.key === 'Escape' && props.closable) {
    e.stopPropagation();
    emit('close');
    return;
  }
  if (e.key !== 'Tab' || !panel.value) return;
  const items = [...panel.value.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

onMounted(async () => {
  previous = document.activeElement;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey);
  await nextTick();
  (panel.value?.querySelector('[data-autofocus]') || panel.value)?.focus();
});

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  document.removeEventListener('keydown', onKey);
  if (previous && typeof previous.focus === 'function') previous.focus();
});
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop" :class="{ 'is-center': center }" @mousedown.self="closable && emit('close')">
      <div ref="panel" class="modal" :class="{ 'modal-wide': wide }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
        <header class="modal-head">
          <h2>{{ title }}</h2>
          <button v-if="closable" class="modal-x" type="button" aria-label="Close" @click="emit('close')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div class="modal-body"><slot /></div>
        <footer v-if="$slots.footer" class="modal-foot"><slot name="footer" /></footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-backdrop { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px; background: rgba(15, 18, 52, .5); animation: fade .15s ease; }
.modal { width: 100%; max-width: 520px; max-height: calc(100vh - 32px); display: flex; flex-direction: column; background: #fff; border-radius: 20px; box-shadow: 0 24px 60px rgba(10, 12, 50, .35); animation: pop .18s ease; outline: none; }
.modal-wide { max-width: 680px; }
.modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 22px; border-bottom: 1px solid var(--line); }
.modal-head h2 { font-size: 18px; font-weight: 800; letter-spacing: -.01em; }
.modal-x { width: 36px; height: 36px; display: grid; place-items: center; border: 0; background: transparent; border-radius: 10px; color: var(--muted); }
.modal-x:hover { background: var(--blue-soft); color: var(--blue); }
.modal-body { padding: 20px 22px; overflow-y: auto; }
.modal-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; padding: 14px 22px; border-top: 1px solid var(--line); background: #fafbff; border-radius: 0 0 20px 20px; }
@keyframes fade { from { opacity: 0; } }
@keyframes pop { from { opacity: 0; transform: translateY(10px) scale(.98); } }
@media (max-width: 560px) {
  .modal-backdrop.is-center { align-items: center; padding: 16px; }
  .modal-backdrop.is-center .modal { max-width: 420px; border-radius: 20px; }
  .modal-backdrop.is-center .modal-foot { border-radius: 0 0 20px 20px; }
  .modal-backdrop { align-items: end; padding: 0; }
  .modal, .modal-wide { max-width: none; max-height: 92vh; border-radius: 20px 20px 0 0; }
  .modal-foot { border-radius: 0; }
  .modal-foot .btn { flex: 1; }
}
</style>
