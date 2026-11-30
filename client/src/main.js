import { createApp } from 'vue';
import App from './App.vue';
import { setUnauthorizedHandler } from './api.js';
import router from './router.js';
import './styles.css';

setUnauthorizedHandler(() => {
  if (router.currentRoute.value.name !== 'login') router.replace({ name: 'login', query: { expired: '1' } });
});

createApp(App).use(router).mount('#app');
