import { createRouter, createWebHistory } from 'vue-router'
import HomePage from '../pages/HomePage.vue'

const router = createRouter({
  history: createWebHistory('/note/'),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomePage,
    },
    {
      path: '/post/:slug',
      name: 'post',
      component: () => import('../pages/PostPage.vue'),
    },
    {
      path: '/write',
      name: 'write',
      component: () => import('../pages/WritePage.vue'),
    },
    {
      path: '/write/:slug',
      name: 'edit',
      component: () => import('../pages/WritePage.vue'),
    },
  ],
})

export default router
