import { createRouter, createWebHistory } from 'vue-router'

import Login from '@/views/Login.vue'
import Layout from '@/views/Layout.vue'
import AITriage from '@/views/AITriage.vue'
import Ehr from '@/views/Ehr.vue'
import Appointment from '@/views/Appointment.vue'
import Chat from '@/views/Chat.vue'
import PlaceholderView from '@/views/PlaceholderView.vue'
import UserManage from '@/views/UserManage.vue'
import ArticleManage from '@/views/ArticleManage.vue'
import MySchedule from '@/views/MySchedule.vue'
import MyPatients from '@/views/MyPatients.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'Login', component: Login },
    {
      path: '/',
      name: 'Layout',
      component: Layout,
      redirect: '/ai-triage',
      children: [
        { path: 'ehr', name: 'EHR', component: Ehr },
        { path: 'appointment', name: 'Appointment', component: Appointment },
        { path: 'ai-triage', name: 'AITriage', component: AITriage },
        { path: 'chat', name: 'Chat', component: Chat },
        {
          path: 'my-patients',
          name: 'MyPatients',
          component: MyPatients
        },
        {
          path: 'my-schedule',
          name: 'MySchedule',
          component: MySchedule
        },
        {
          path: 'user-manage',
          name: 'UserManage',
          component: UserManage
        },
        {
          path: 'article-manage',
          name: 'ArticleManage',
          component: ArticleManage
        }
      ]
    }
  ]
})

router.beforeEach((to) => {
  const token = localStorage.getItem('token')
  if (to.path !== '/login' && !token) {
    return { path: '/login', replace: true }
  }
  return true
})

export default router
