import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import Dashboard from './views/Dashboard.vue'
import Inventory from './views/Inventory.vue'
import Categories from './views/Categories.vue'
import Orders from './views/Orders.vue'
import Demand from './views/Demand.vue'
import Spending from './views/Spending.vue'
import Restocking from './views/Restocking.vue'
import Suppliers from './views/Suppliers.vue'
import Reports from './views/Reports.vue'
import AuditLog from './views/AuditLog.vue'
// Imported for its side effect: applies the saved/preferred theme before mount
import './composables/useTheme'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: Dashboard },
    { path: '/inventory', component: Inventory },
    { path: '/categories', component: Categories },
    { path: '/orders', component: Orders },
    { path: '/demand', component: Demand },
    { path: '/restocking', component: Restocking },
    { path: '/suppliers', component: Suppliers },
    { path: '/spending', component: Spending },
    { path: '/reports', component: Reports },
    { path: '/audit-log', component: AuditLog }
  ]
})

const app = createApp(App)
app.use(router)
app.mount('#app')
