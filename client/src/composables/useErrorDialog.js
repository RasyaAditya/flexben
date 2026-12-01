import { reactive } from 'vue';

/** One shared error popup. Any failure the user should know about is shown through showErrorDialog(). */
export const errorDialog = reactive({ open: false, title: 'Something went wrong', message: '' });

export function showErrorDialog(message, title = 'Something went wrong') {
  if (!message) return;
  errorDialog.title = title;
  errorDialog.message = String(message);
  errorDialog.open = true;
}

export function closeErrorDialog() {
  errorDialog.open = false;
}
