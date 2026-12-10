<template>
  <div class="suppliers">
    <div class="page-header">
      <h2>{{ t('suppliers.title') }}</h2>
      <p>{{ t('suppliers.description') }}</p>
    </div>

    <div v-if="loading" class="loading">{{ t('common.loading') }}</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">{{ t('suppliers.stats.count') }}</div>
          <div class="stat-value">{{ suppliers.length }}</div>
        </div>
        <div class="stat-card success">
          <div class="stat-label">{{ t('suppliers.stats.avgOnTime') }}</div>
          <div class="stat-value">{{ avgOnTime }}</div>
        </div>
        <div class="stat-card info">
          <div class="stat-label">{{ t('suppliers.stats.avgLeadTime') }}</div>
          <div class="stat-value">{{ avgLeadTime }}</div>
        </div>
        <div class="stat-card warning">
          <div class="stat-label">{{ t('suppliers.stats.underReview') }}</div>
          <div class="stat-value">{{ underReviewCount }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t('suppliers.listTitle') }} ({{ suppliers.length }})</h3>
        </div>
        <div v-if="suppliers.length === 0" class="loading">{{ t('suppliers.noSuppliers') }}</div>
        <div v-else class="table-container">
          <table>
            <thead>
              <tr>
                <th>{{ t('suppliers.table.name') }}</th>
                <th>{{ t('suppliers.table.categories') }}</th>
                <th>{{ t('suppliers.table.items') }}</th>
                <th>{{ t('suppliers.table.leadTime') }}</th>
                <th>{{ t('suppliers.table.onTimeRate') }}</th>
                <th>{{ t('suppliers.table.reliability') }}</th>
                <th>{{ t('suppliers.table.status') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="s in suppliers"
                :key="s.id"
                class="clickable-row"
                tabindex="0"
                role="button"
                :aria-label="s.name"
                @click="openSupplier(s.id)"
                @keydown.enter.prevent="openSupplier(s.id)"
                @keydown.space.prevent="openSupplier(s.id)"
              >
                <td>
                  <strong>{{ s.name }}</strong>
                  <div class="sub-text">{{ s.city }}, {{ s.country }}</div>
                </td>
                <!-- Suppliers with no stocked items have no categories: show a dash -->
                <td>{{ s.categories && s.categories.length ? s.categories.map(translateCategory).join(', ') : '-' }}</td>
                <td>{{ s.item_count }}</td>
                <td>{{ s.lead_time_days }}</td>
                <td>{{ formatRate(s.on_time_rate) }}</td>
                <td>
                  <span :class="['badge', reliabilityClass(s.reliability)]">{{ t(`suppliers.reliability.${s.reliability}`) }}</span>
                </td>
                <td>
                  <span :class="['badge', s.status === 'active' ? 'success' : 'warning']">{{ t(`suppliers.status.${s.status}`) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <SupplierDetailModal
      :is-open="showModal"
      :supplier-id="selectedId"
      @close="closeSupplier"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useI18n } from '../composables/useI18n'
import SupplierDetailModal from '../components/SupplierDetailModal.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const loading = ref(true)
const error = ref(null)
const suppliers = ref([])
const showModal = ref(false)
const selectedId = ref(null)

const formatRate = (rate) => (typeof rate === 'number' && Number.isFinite(rate) ? `${rate.toFixed(1)}%` : '-')

const reliabilityClass = (level) => ({ high: 'success', medium: 'warning', low: 'danger' }[level] || 'info')

const translateCategory = (category) => {
  const map = {
    'Circuit Boards': 'categories.circuitBoards',
    'Sensors': 'categories.sensors',
    'Actuators': 'categories.actuators',
    'Controllers': 'categories.controllers',
    'Power Supplies': 'categories.powerSupplies'
  }
  return map[category] ? t(map[category]) : category
}

const average = (values) => {
  const nums = values.filter(v => typeof v === 'number' && Number.isFinite(v))
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null
}

const avgOnTime = computed(() => {
  const avg = average(suppliers.value.map(s => s.on_time_rate))
  return avg === null ? '-' : `${avg.toFixed(1)}%`
})

const avgLeadTime = computed(() => {
  const avg = average(suppliers.value.map(s => s.lead_time_days))
  return avg === null ? '-' : t('suppliers.detail.days', { count: avg.toFixed(1) })
})

const underReviewCount = computed(() => suppliers.value.filter(s => s.status === 'under_review').length)

// Keep the URL (?id=) in sync so a supplier can be deep-linked and shared
const openSupplier = (id) => {
  router.push({ path: '/suppliers', query: { id } })
}

const closeSupplier = () => {
  router.push({ path: '/suppliers' })
}

// The route query is the source of truth for the modal
const syncFromRoute = () => {
  const id = typeof route.query.id === 'string' ? route.query.id : null
  selectedId.value = id
  showModal.value = !!id
}

watch(() => route.query.id, syncFromRoute)

const loadSuppliers = async () => {
  try {
    loading.value = true
    error.value = null
    suppliers.value = await api.getSuppliers()
  } catch (err) {
    error.value = t('suppliers.loadError') + ': ' + err.message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  syncFromRoute()
  loadSuppliers()
})
</script>

<style scoped>
.table-container table {
  min-width: 900px;
}

.clickable-row {
  cursor: pointer;
}

.clickable-row:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.sub-text {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  margin-top: 2px;
}
</style>
