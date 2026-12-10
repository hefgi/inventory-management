import { ref, computed, watch } from 'vue'
import { api } from '../api'
import { useFilters } from './useFilters'

// Shared module-level state (singleton pattern, like useFilters/useI18n)
const alerts = ref([])
const loading = ref(false)
const error = ref(null)

const STORAGE_KEY = 'low-stock-dismissed'

// Dismissals are keyed by sku|warehouse|quantity_on_hand. Including the quantity
// means an alert reappears automatically when stock changes (e.g. it drops
// further), instead of staying hidden forever.
const alertKey = (a) => `${a.sku}|${a.warehouse}|${a.quantity_on_hand}`

const readDismissed = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch (e) {
    // localStorage unavailable or corrupt JSON
    return []
  }
}
const dismissedKeys = ref(readDismissed())

const persist = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dismissedKeys.value))
  } catch (e) {
    // ignore: dismissal then lasts for this session only
  }
}

const visibleAlerts = computed(() => alerts.value.filter(a => !dismissedKeys.value.includes(alertKey(a))))
const visibleCount = computed(() => visibleAlerts.value.length)
const visibleCritical = computed(() => visibleAlerts.value.filter(a => a.severity === 'critical').length)
// Only count dismissals that match a currently loaded alert; stale keys for
// changed stock would otherwise inflate the "Show N dismissed" count.
const dismissedCount = computed(() => alerts.value.length - visibleAlerts.value.length)

// Guards against out-of-order responses when filters change quickly
let requestId = 0

const load = async (filters = {}) => {
  const id = ++requestId
  loading.value = true
  error.value = null
  try {
    const data = await api.getLowStockAlerts(filters)
    if (id !== requestId) return
    alerts.value = data.alerts || []
    // Stale dismissal keys are intentionally not pruned: filtered responses
    // are partial, so pruning would forget dismissals outside the current filter.
  } catch (err) {
    if (id !== requestId) return
    error.value = err.message || 'error'
    console.error('Failed to load low-stock alerts:', err)
  } finally {
    if (id === requestId) loading.value = false
  }
}

const dismiss = (alert) => {
  const key = alertKey(alert)
  if (!dismissedKeys.value.includes(key)) {
    dismissedKeys.value = [...dismissedKeys.value, key]
    persist()
  }
}

// Restores only the alerts currently loaded; dismissals for other filter
// scopes stay untouched.
const restoreAll = () => {
  const current = new Set(alerts.value.map(alertKey))
  dismissedKeys.value = dismissedKeys.value.filter(k => !current.has(k))
  persist()
}

const { selectedLocation, selectedCategory } = useFilters()

// Only warehouse/category apply to inventory (it has no month dimension).
const reload = () => load({ warehouse: selectedLocation.value, category: selectedCategory.value })

// Watcher lives at module level (not in a component scope) so it is created once
// and survives any single component unmounting. Keeps the badge in sync with the filter bar.
watch([selectedLocation, selectedCategory], reload)

export function useLowStockAlerts() {
  return {
    alerts,
    loading,
    error,
    visibleAlerts,
    visibleCount,
    visibleCritical,
    dismissedCount,
    load: reload,
    dismiss,
    restoreAll
  }
}
