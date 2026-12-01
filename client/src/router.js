import { createRouter, createWebHistory } from 'vue-router';
import { isLoggedIn } from './session.js';
import HomeView from './views/HomeView.vue';
import LoginView from './views/LoginView.vue';
import ReimbView from './views/ReimbView.vue';
import RegistrationView from './views/RegistrationView.vue';
import RulesView from './views/RulesView.vue';

const routes = [
  { path: '/login', name: 'login', component: LoginView, meta: { title: 'Sign in' } },
  { path: '/', name: 'home', component: HomeView, meta: { auth: true, title: 'Home' } },
  { path: '/reimbursement', name: 'reimbursement', component: ReimbView, meta: { auth: true, title: 'Reimbursement' } },
  { path: '/registration', name: 'registration', component: RegistrationView, meta: { auth: true, title: 'Registration' } },
  { path: '/rules', name: 'rules', component: RulesView, meta: { auth: true, title: 'Rules' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  // A link from the chatbot carries ?token=...; exchange it on the sign-in page first.
  if (to.query.token && to.name !== 'login') return { name: 'login', query: { token: to.query.token } };
  if (to.meta.auth && !isLoggedIn()) return { name: 'login' };
  return true;
});

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Flexible Benefit` : 'Flexible Benefit';
});

export default router;
