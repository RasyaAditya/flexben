import { reactive } from 'vue';
import { showErrorDialog } from './useErrorDialog.js';

export const toasts = reactive([]);
let nextId = 1;

export function useToast() {
  function push(message, tone = 'ok', ms = 4000) {
    const id = nextId++;
    toasts.push({ id, message, tone });
    setTimeout(() => dismiss(id), ms);
  }
  function dismiss(id) {
    const i = toasts.findIndex((t) => t.id === id);
    if (i >= 0) toasts.splice(i, 1);
  }
  return { push, dismiss, success: (m) => push(m, 'ok'), error: (m) => showErrorDialog(m) };
}
