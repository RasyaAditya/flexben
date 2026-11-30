import { reactive } from 'vue';

/** The opening animation plays once per page load, never when moving between pages. */
export const splash = reactive({ done: false });
