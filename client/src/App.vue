<template>
  <div class="app-shell" :class="{ 'sidebar-collapsed': collapsed }">
    <aside class="sidebar" :class="{ 'is-open': mobileOpen }" :aria-label="t('nav.companyName')">
      <div class="sidebar-brand">
        <div class="brand-mark" aria-hidden="true">CC</div>
        <div class="brand-text">
          <span class="brand-name">{{ t('nav.companyName') }}</span>
          <span class="brand-subtitle">{{ t('nav.subtitle') }}</span>
        </div>
      </div>
      <nav class="sidebar-nav" :aria-label="t('nav.companyName')">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-item"
          active-class=""
          exact-active-class="is-active"
          :title="collapsed ? t(item.labelKey) : null"
        >
          <svg class="nav-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <template v-if="item.icon === 'grid'">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </template>
            <template v-else-if="item.icon === 'box'">
              <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
              <path d="M3 8l9 5 9-5" />
              <path d="M12 13v8" />
            </template>
            <template v-else-if="item.icon === 'tag'">
              <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z" />
              <circle cx="8" cy="8" r="1.25" />
            </template>
            <template v-else-if="item.icon === 'clipboard'">
              <rect x="5" y="4" width="14" height="17" rx="2" />
              <path d="M9 4h6v3H9z" />
              <path d="M9 12h6M9 16h6" />
            </template>
            <template v-else-if="item.icon === 'dollar'">
              <path d="M12 3v18" />
              <path d="M16 7.5C15.2 6.6 13.8 6 12 6c-2.2 0-4 1-4 3s1.8 2.6 4 3 4 1 4 3-1.8 3-4 3c-1.8 0-3.2-.6-4-1.5" />
            </template>
            <template v-else-if="item.icon === 'trending'">
              <path d="M3 17l6-6 4 4 8-8" />
              <path d="M15 7h6v6" />
            </template>
            <template v-else-if="item.icon === 'cart'">
              <circle cx="9" cy="20" r="1.25" />
              <circle cx="18" cy="20" r="1.25" />
              <path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h9.7a1 1 0 0 0 1-.8L21 7H6" />
            </template>
            <template v-else-if="item.icon === 'history'">
              <path d="M3 12a9 9 0 1 0 3-6.7" />
              <path d="M3 4v5h5" />
              <path d="M12 7v5l3 2" />
            </template>
            <template v-else-if="item.icon === 'truck'">
              <path d="M2 6h11v10H2z" />
              <path d="M13 9h4l4 4v3h-8" />
              <circle cx="7" cy="18" r="1.75" />
              <circle cx="17" cy="18" r="1.75" />
            </template>
            <template v-else>
              <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
            </template>
          </svg>
          <span class="nav-label">{{ t(item.labelKey) }}</span>
          <!-- Pill when expanded; dot on the icon when collapsed (see CSS) -->
          <span
            v-if="item.to === '/restocking' && visibleCount > 0"
            :class="['nav-badge', { critical: visibleCritical > 0 }]"
            :aria-label="t('alerts.navBadgeLabel', { count: visibleCount })"
          >{{ visibleCount }}</span>
        </router-link>
      </nav>
      <div class="sidebar-footer">
        <button
          type="button"
          class="collapse-toggle"
          :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
          :aria-expanded="String(!collapsed)"
          @click="toggleCollapsed"
        >
          <svg class="nav-icon collapse-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11 17l-5-5 5-5" />
            <path d="M18 17l-5-5 5-5" />
          </svg>
          <span class="nav-label">{{ collapsed ? 'Expand' : 'Collapse' }}</span>
        </button>
      </div>
    </aside>

    <div v-if="mobileOpen" class="sidebar-backdrop" @click="closeMobile"></div>

    <div class="app-main">
      <header class="topbar">
        <div class="topbar-left">
          <button
            type="button"
            class="hamburger"
            aria-label="Open navigation"
            :aria-expanded="String(mobileOpen)"
            @click="mobileOpen = !mobileOpen"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 class="topbar-title">{{ pageTitle }}</h1>
        </div>
        <div class="topbar-right">
          <button
            type="button"
            class="bell-button"
            :aria-label="t('alerts.openLabel', { count: visibleCount })"
            aria-haspopup="dialog"
            @click="showAlerts = true"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            <span v-if="visibleCount > 0" :class="['bell-badge', { critical: visibleCritical > 0 }]" aria-hidden="true">{{ visibleCount }}</span>
          </button>
          <LanguageSwitcher />
          <ThemeToggle />
          <ProfileMenu
            @show-profile-details="showProfileDetails = true"
            @show-tasks="showTasks = true"
          />
        </div>
      </header>
      <FilterBar />
      <main class="page">
        <router-view />
      </main>
    </div>
  </div>

  <LowStockAlertsPanel :is-open="showAlerts" @close="showAlerts = false" />

  <ProfileDetailsModal
    :is-open="showProfileDetails"
    @close="showProfileDetails = false"
  />

  <TasksModal
    :is-open="showTasks"
    :tasks="tasks"
    @close="showTasks = false"
    @add-task="addTask"
    @delete-task="deleteTask"
    @toggle-task="toggleTask"
  />
</template>

<script>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from './api'
import { useAuth } from './composables/useAuth'
import { useI18n } from './composables/useI18n'
import FilterBar from './components/FilterBar.vue'
import ProfileMenu from './components/ProfileMenu.vue'
import ProfileDetailsModal from './components/ProfileDetailsModal.vue'
import TasksModal from './components/TasksModal.vue'
import LanguageSwitcher from './components/LanguageSwitcher.vue'
import LowStockAlertsPanel from './components/LowStockAlertsPanel.vue'
import { useLowStockAlerts } from './composables/useLowStockAlerts'
import ThemeToggle from './components/ThemeToggle.vue'

export default {
  name: 'App',
  components: {
    FilterBar,
    ProfileMenu,
    ProfileDetailsModal,
    TasksModal,
    LanguageSwitcher,
    LowStockAlertsPanel,
    ThemeToggle
  },
  setup() {
    const { currentUser } = useAuth()
    const { t } = useI18n()
    const { visibleCount, visibleCritical, load: loadAlerts } = useLowStockAlerts()
    const showAlerts = ref(false)
    const route = useRoute()

    const navItems = [
      { to: '/', labelKey: 'nav.overview', icon: 'grid' },
      { to: '/inventory', labelKey: 'nav.inventory', icon: 'box' },
      { to: '/categories', labelKey: 'nav.categories', icon: 'tag' },
      { to: '/orders', labelKey: 'nav.orders', icon: 'clipboard' },
      { to: '/spending', labelKey: 'nav.finance', icon: 'dollar' },
      { to: '/demand', labelKey: 'nav.demandForecast', icon: 'trending' },
      { to: '/restocking', labelKey: 'nav.restocking', icon: 'cart' },
      { to: '/suppliers', labelKey: 'nav.suppliers', icon: 'truck' },
      { to: '/reports', labelKey: 'nav.reports', icon: 'chart' },
      { to: '/audit-log', labelKey: 'nav.auditLog', icon: 'history' }
    ]

    const pageTitle = computed(() => {
      const item = navItems.find(i => i.to === route.path)
      return item ? t(item.labelKey) : ''
    })

    const readCollapsed = () => {
      try {
        const stored = localStorage.getItem('sidebar-collapsed')
        if (stored !== null) return stored === 'true'
      } catch (e) {
        // localStorage unavailable
      }
      return window.matchMedia('(max-width: 1023px)').matches
    }
    const collapsed = ref(readCollapsed())
    const mobileOpen = ref(false)

    const toggleCollapsed = () => {
      collapsed.value = !collapsed.value
      try {
        localStorage.setItem('sidebar-collapsed', String(collapsed.value))
      } catch (e) {
        // ignore
      }
    }
    const closeMobile = () => { mobileOpen.value = false }
    const onKeydown = (e) => {
      if (e.key === 'Escape') closeMobile()
    }
    watch(() => route.path, closeMobile)
    const showProfileDetails = ref(false)
    const showTasks = ref(false)
    const apiTasks = ref([])

    // Merge mock tasks from currentUser with API tasks
    const tasks = computed(() => {
      return [...currentUser.value.tasks, ...apiTasks.value]
    })

    const loadTasks = async () => {
      try {
        apiTasks.value = await api.getTasks()
      } catch (err) {
        console.error('Failed to load tasks:', err)
      }
    }

    const addTask = async (taskData) => {
      try {
        const newTask = await api.createTask(taskData)
        // Add new task to the beginning of the array
        apiTasks.value.unshift(newTask)
      } catch (err) {
        console.error('Failed to add task:', err)
      }
    }

    const deleteTask = async (taskId) => {
      try {
        // Check if it's a mock task (from currentUser)
        const isMockTask = currentUser.value.tasks.some(t => t.id === taskId)

        if (isMockTask) {
          // Remove from mock tasks
          const index = currentUser.value.tasks.findIndex(t => t.id === taskId)
          if (index !== -1) {
            currentUser.value.tasks.splice(index, 1)
          }
        } else {
          // Remove from API tasks
          await api.deleteTask(taskId)
          apiTasks.value = apiTasks.value.filter(t => t.id !== taskId)
        }
      } catch (err) {
        console.error('Failed to delete task:', err)
      }
    }

    const toggleTask = async (taskId) => {
      try {
        // Check if it's a mock task (from currentUser)
        const mockTask = currentUser.value.tasks.find(t => t.id === taskId)

        if (mockTask) {
          // Toggle mock task status
          mockTask.status = mockTask.status === 'pending' ? 'completed' : 'pending'
        } else {
          // Toggle API task
          const updatedTask = await api.toggleTask(taskId)
          const index = apiTasks.value.findIndex(t => t.id === taskId)
          if (index !== -1) {
            apiTasks.value[index] = updatedTask
          }
        }
      } catch (err) {
        console.error('Failed to toggle task:', err)
      }
    }

    onMounted(() => {
      loadTasks()
      loadAlerts()
      window.addEventListener('keydown', onKeydown)
    })
    onUnmounted(() => {
      window.removeEventListener('keydown', onKeydown)
    })

    return {
      t,
      navItems,
      pageTitle,
      collapsed,
      mobileOpen,
      toggleCollapsed,
      closeMobile,
      showProfileDetails,
      showTasks,
      showAlerts,
      visibleCount,
      visibleCritical,
      tasks,
      addTask,
      deleteTask,
      toggleTask
    }
  }
}
</script>


<style>
:root {
  color-scheme: light;
  /* Neutrals (navy-tinted). Muted text keeps >= 4.5:1 on surface, bg and surface-muted. */
  --color-bg: #f4f6fa;
  --color-surface: #ffffff;
  --color-surface-muted: #e9edf4;
  --color-border: #dce2ec;
  --color-border-strong: #c1cbdb;
  --color-text: #0b1f3a;
  --color-text-muted: #4d5b73;
  --color-text-subtle: #637089;

  /* Sidebar: brand navy in both modes */
  --sidebar-bg: #0b1f3a;
  --sidebar-text: #c9d4e5;
  --sidebar-text-muted: #8b9bb5;
  --sidebar-hover: rgba(255, 255, 255, 0.07);
  --sidebar-active-bg: rgba(249, 115, 22, 0.18);
  --sidebar-active-text: #ffffff;

  /* Brand. --color-primary is a deep orange so white text on it and the focus ring
     both pass WCAG AA (5.2:1 on white). --color-accent is the bright brand orange,
     used only for decorative fills that carry navy text (brand mark, nav marker). */
  --color-primary: #c2410c;
  --color-primary-hover: #9a3412;
  --color-on-primary: #ffffff;
  --color-accent: #f97316;
  --color-on-accent: #0b1f3a;
  --focus-ring: rgba(194, 65, 12, 0.25);
  --overlay-bg: rgba(11, 31, 58, 0.45);

  /* Status. Warning is yellow (not amber) so it stays distinct from the orange brand. */
  --color-success: #10b981;
  --color-info: #3b82f6;
  --color-warning: #eab308;
  --color-danger: #ef4444;
  --color-chart-violet: #8b5cf6; /* extra categorical series (operational costs) */

  /* Status tints (badges, alerts) and their readable text */
  --success-bg: #d1fae5;  --success-text: #065f46;
  --warning-bg: #fef08a;  --warning-text: #854d0e;
  --danger-bg: #fecaca;   --danger-text: #991b1b;
  --info-bg: #dbeafe;     --info-text: #1e40af;
  --indigo-bg: #e0e7ff;   --indigo-text: #3730a3;
  --danger-surface: #fef2f2; /* alert box background */
  --danger-surface-border: #fecaca;
  --accent-tint-success: #d1fae5;
  --accent-tint-info: #dbeafe;
  --accent-tint-warning: #fef9c3;
  --accent-tint-danger: #fee2e2;
  --accent-tint-primary: #ffedd5;

  /* Spacing scale (4px base) */
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px; --space-4: 16px;
  --space-5: 20px; --space-6: 24px; --space-8: 32px; --space-10: 40px;

  /* Radius, shadow, type */
  --radius-sm: 6px; --radius-md: 8px; --radius-lg: 12px;
  --shadow-sm: 0 1px 2px rgba(11, 31, 58, 0.06);
  --shadow-md: 0 4px 12px rgba(11, 31, 58, 0.1);
  --font-sans: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --text-xs: 12px; --text-sm: 13px; --text-base: 14px;
  --text-lg: 16px; --text-xl: 20px; --text-2xl: 24px;

  /* Layout */
  --sidebar-width: 240px;
  --sidebar-width-collapsed: 72px;
  --topbar-height: 60px;
  --content-max-width: 1440px;
}

/* Dark theme: overrides the tokens above; toggled via <html data-theme="dark"> (useTheme). */
[data-theme="dark"] {
  color-scheme: dark; /* native inputs, scrollbars follow */

  /* Deep navy surfaces */
  --color-bg: #0a1628;
  --color-surface: #112240;
  --color-surface-muted: #18294a;
  --color-border: #223a63;
  --color-border-strong: #2f4b7a;
  --color-text: #e6edf7;
  --color-text-muted: #9fb0cc;
  --color-text-subtle: #7d8fae;

  /* Darker than the page bg so the sidebar still separates from content */
  --sidebar-bg: #07101f;

  /* Lighter orange on dark: navy text on it is 8:1, and it reads as link text (7:1). */
  --color-primary: #fb923c;
  --color-primary-hover: #fdba74;
  --color-on-primary: #0a1628;
  --focus-ring: rgba(251, 146, 60, 0.3);
  --overlay-bg: rgba(3, 8, 18, 0.6);

  --success-bg: rgba(16, 185, 129, 0.15);  --success-text: #6ee7b7;
  --warning-bg: rgba(234, 179, 8, 0.16);   --warning-text: #fde047;
  --danger-bg: rgba(239, 68, 68, 0.15);    --danger-text: #fca5a5;
  --info-bg: rgba(59, 130, 246, 0.15);     --info-text: #93c5fd;
  --indigo-bg: rgba(99, 102, 241, 0.18);   --indigo-text: #a5b4fc;
  --danger-surface: rgba(239, 68, 68, 0.1);
  --danger-surface-border: rgba(239, 68, 68, 0.35);
  --accent-tint-success: rgba(16, 185, 129, 0.15);
  --accent-tint-info: rgba(59, 130, 246, 0.15);
  --accent-tint-warning: rgba(234, 179, 8, 0.15);
  --accent-tint-danger: rgba(239, 68, 68, 0.15);
  --accent-tint-primary: rgba(251, 146, 60, 0.15);

  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.4);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.5);
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: var(--font-sans);
  font-size: var(--text-base);
  background: var(--color-bg);
  color: var(--color-text);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Focusable table rows: draw the ring inside the row so the table's
   scroll container does not clip it */
tr[tabindex]:focus-visible {
  outline-offset: -2px;
}

/* ---------- App shell ---------- */
.app-shell {
  display: grid;
  grid-template-columns: var(--sidebar-width) 1fr;
  height: 100vh;
  transition: grid-template-columns 200ms ease;
}

.app-shell.sidebar-collapsed {
  grid-template-columns: var(--sidebar-width-collapsed) 1fr;
}

.sidebar {
  background: var(--sidebar-bg);
  color: var(--sidebar-text);
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  min-width: 0;
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-5) var(--space-4);
  margin-bottom: var(--space-4);
  min-height: var(--topbar-height);
}

.brand-mark {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  background: var(--color-accent);
  color: var(--color-on-accent);
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: 0.02em;
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-name {
  color: #ffffff;
  font-size: var(--text-base);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-subtitle {
  color: var(--sidebar-text-muted);
  font-size: var(--text-xs);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: 0 var(--space-3);
  overflow-y: auto;
}

.nav-item,
.collapse-toggle {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  height: 40px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-md);
  color: var(--sidebar-text);
  font-family: inherit;
  font-size: var(--text-base);
  font-weight: 500;
  text-decoration: none;
  background: transparent;
  border: none;
  cursor: pointer;
  width: 100%;
  text-align: left;
  transition: background-color 150ms ease, color 150ms ease;
}

.nav-item:hover,
.collapse-toggle:hover {
  background: var(--sidebar-hover);
  color: #ffffff;
}

.nav-item.is-active {
  background: var(--sidebar-active-bg);
  color: var(--sidebar-active-text);
}

.nav-item.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--color-accent);
}

.nav-icon {
  flex-shrink: 0;
}

.nav-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-footer {
  padding: var(--space-3);
  border-top: 1px solid var(--sidebar-hover);
}

.collapse-icon {
  transition: transform 200ms ease;
}

.sidebar-collapsed .collapse-icon {
  transform: rotate(180deg);
}

.sidebar-backdrop {
  display: none;
}

.app-main {
  min-width: 0;
  height: 100vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 100;
  flex-shrink: 0;
  height: var(--topbar-height);
  padding: 0 var(--space-8);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.topbar-left,
.topbar-right {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.topbar-right {
  gap: var(--space-4);
}

.topbar-title {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hamburger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
}

.hamburger:hover {
  background: var(--color-surface-muted);
}

.page {
  flex: 1;
  width: 100%;
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--space-8);
}

/* ---------- Low-stock alert badges ---------- */
.nav-badge {
  margin-left: auto;
  min-width: 20px;
  padding: 0 var(--space-2);
  border-radius: 999px;
  background: var(--warning-bg);
  color: var(--warning-text);
  font-size: var(--text-xs);
  font-weight: 600;
  line-height: 20px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.nav-badge.critical {
  background: var(--danger-bg);
  color: var(--danger-text);
}

.bell-button {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}

.bell-button:hover {
  background: var(--color-surface-muted);
  color: var(--color-text);
}

.bell-badge {
  position: absolute;
  top: 0;
  right: 0;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--color-warning);
  color: var(--color-on-accent); /* navy on yellow; white would fail contrast */
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.bell-badge.critical {
  background: var(--color-danger);
}

@media (min-width: 768px) {
  /* Collapsed sidebar: the pill becomes a dot on the icon corner */
  .sidebar-collapsed .nav-badge {
    position: absolute;
    top: 8px;
    right: 14px;
    min-width: 0;
    width: 8px;
    height: 8px;
    padding: 0;
    background: var(--color-warning);
    font-size: 0;
    line-height: 0;
  }
  .sidebar-collapsed .nav-badge.critical {
    background: var(--color-danger);
  }
  .sidebar-collapsed .sidebar-brand {
    justify-content: center;
    padding-left: 0;
    padding-right: 0;
  }
  .sidebar-collapsed .brand-text,
  .sidebar-collapsed .nav-label {
    display: none;
  }
  .sidebar-collapsed .nav-item,
  .sidebar-collapsed .collapse-toggle {
    justify-content: center;
    padding: 0;
  }
}

@media (max-width: 767px) {
  .app-shell,
  .app-shell.sidebar-collapsed {
    grid-template-columns: 1fr;
  }

  .sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: var(--sidebar-width);
    z-index: 1100;
    transform: translateX(-100%);
    transition: transform 200ms ease;
  }

  .sidebar.is-open {
    transform: translateX(0);
  }

  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 1050;
    background: var(--overlay-bg);
  }

  .collapse-toggle {
    display: none;
  }

  .hamburger {
    display: inline-flex;
  }

  .topbar {
    padding: 0 var(--space-4);
    gap: var(--space-2);
  }

  /* Four controls at the desktop gap left the page title about 85px at 375px,
     so "Restocking" and "Demand Forecast" were cut off */
  .topbar-left,
  .topbar-right {
    gap: var(--space-2);
  }

  .topbar-title {
    font-size: var(--text-base);
  }

  .page {
    padding: var(--space-4);
  }
}

/* ---------- Page header ---------- */
.page-header {
  margin-bottom: var(--space-6);
}

.page-header h2 {
  font-size: var(--text-2xl);
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: var(--space-1);
  letter-spacing: -0.01em;
}

.page-header p {
  color: var(--color-text-muted);
  font-size: var(--text-base);
}

/* ---------- Stat tiles ---------- */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--space-6);
  margin-bottom: var(--space-6);
}

.stat-card {
  background: var(--color-surface);
  padding: var(--space-6);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
  transition: box-shadow 150ms ease, border-color 150ms ease;
}

.stat-card:hover {
  border-color: var(--color-border-strong);
  box-shadow: var(--shadow-md);
}

.stat-label {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: var(--space-2);
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
}

.stat-card.warning .stat-value {
  color: var(--warning-text);
}

.stat-card.success .stat-value {
  color: var(--success-text);
}

.stat-card.danger .stat-value {
  color: var(--danger-text);
}

.stat-card.info .stat-value {
  color: var(--info-text);
}

/* ---------- Cards ---------- */
.card {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
  margin-bottom: var(--space-6);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.card-title {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
}

/* ---------- Tables ---------- */
.table-container {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

thead {
  background: var(--color-surface-muted);
}

th {
  text-align: left;
  padding: var(--space-3) var(--space-4);
  font-weight: 600;
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  white-space: nowrap;
}

td {
  padding: var(--space-3) var(--space-4);
  height: 48px;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text);
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr {
  transition: background-color 150ms ease;
}

tbody tr:hover {
  background: var(--color-surface-muted);
}

/* ---------- Badges ---------- */
.badge {
  display: inline-block;
  padding: 2px var(--space-2);
  border-radius: 999px;
  font-size: var(--text-xs);
  font-weight: 500;
  line-height: 1.5;
  text-transform: capitalize;
  white-space: nowrap;
}

.badge.success {
  background: var(--success-bg);
  color: var(--success-text);
}

.badge.warning {
  background: var(--warning-bg);
  color: var(--warning-text);
}

.badge.danger {
  background: var(--danger-bg);
  color: var(--danger-text);
}

.badge.info {
  background: var(--info-bg);
  color: var(--info-text);
}

.badge.increasing {
  background: var(--success-bg);
  color: var(--success-text);
}

.badge.decreasing {
  background: var(--danger-bg);
  color: var(--danger-text);
}

.badge.stable {
  background: var(--indigo-bg);
  color: var(--indigo-text);
}

.badge.high {
  background: var(--danger-bg);
  color: var(--danger-text);
}

.badge.medium {
  background: var(--warning-bg);
  color: var(--warning-text);
}

.badge.low {
  background: var(--info-bg);
  color: var(--info-text);
}

/* ---------- States ---------- */
.loading {
  text-align: center;
  padding: var(--space-10);
  color: var(--color-text-muted);
  font-size: var(--text-base);
}

.error {
  background: var(--danger-surface);
  border: 1px solid var(--danger-surface-border);
  color: var(--danger-text);
  padding: var(--space-4);
  border-radius: var(--radius-md);
  margin: var(--space-4) 0;
  font-size: var(--text-base);
}

/* ---------- Buttons ---------- */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  height: 36px;
  padding: 0 var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-family: inherit;
  font-size: var(--text-base);
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-sm {
  height: 32px;
  padding: 0 var(--space-3);
}

.btn-primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn-secondary {
  background: var(--color-surface);
  border-color: var(--color-border-strong);
  color: var(--color-text);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-surface-muted);
}

.btn-ghost {
  background: transparent;
  color: var(--color-text-muted);
}

.btn-ghost:hover:not(:disabled) {
  background: var(--color-surface-muted);
  color: var(--color-text);
}

/* ---------- Form controls ---------- */
select,
input[type='text'],
input[type='search'],
input[type='number'],
input[type='date'] {
  height: 36px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  font-size: var(--text-base);
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

textarea {
  min-height: 36px;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  font-size: var(--text-base);
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

select:focus,
input[type='text']:focus,
input[type='search']:focus,
input[type='number']:focus,
input[type='date']:focus,
textarea:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--focus-ring);
}

/* ---------- Modal base ---------- */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4);
  background: var(--overlay-bg);
}

.modal-container {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  max-height: 90vh;
  overflow: auto;
  width: 100%;
  max-width: 560px;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-6);
  border-bottom: 1px solid var(--color-border);
}

.modal-body {
  padding: var(--space-6);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-6);
  border-top: 1px solid var(--color-border);
}

.close-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}

.close-button:hover {
  background: var(--color-surface-muted);
  color: var(--color-text);
}
</style>
