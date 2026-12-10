<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="isOpen" class="modal-overlay" @click="close">
        <div
          class="modal-container"
          role="dialog"
          aria-modal="true"
          :aria-label="t('suppliers.detail.title')"
          @click.stop
        >
          <div class="modal-header">
            <h3 class="modal-title">{{ t('suppliers.detail.title') }}</h3>
            <button class="close-button" :aria-label="t('common.close')" @click="close">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M15 5L5 15M5 5L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>

          <div class="modal-body">
            <div v-if="loading" class="state-message">{{ t('common.loading') }}</div>
            <div v-else-if="error" class="error-message" role="alert">{{ error }}</div>
            <template v-else-if="supplier">
              <div class="supplier-header">
                <div class="supplier-title-section">
                  <h4 class="supplier-name">{{ supplier.name }}</h4>
                  <div class="supplier-id">{{ supplier.id }}</div>
                </div>
                <span :class="['badge', statusClass]">{{ t(`suppliers.status.${supplier.status}`) }}</span>
              </div>

              <div class="summary-grid">
                <div class="summary-card">
                  <div class="info-label">{{ t('suppliers.detail.leadTime') }}</div>
                  <div class="summary-value">{{ t('suppliers.detail.days', { count: supplier.lead_time_days }) }}</div>
                </div>
                <div class="summary-card">
                  <div class="info-label">{{ t('suppliers.detail.onTimeRate') }}</div>
                  <div class="summary-value">{{ formatRate(supplier.on_time_rate) }}</div>
                  <div class="summary-sub">
                    {{ t('suppliers.detail.onTimeSummary', { onTime: supplier.on_time_deliveries, total: supplier.deliveries_last_12m }) }}
                  </div>
                </div>
                <div class="summary-card">
                  <div class="info-label">{{ t('suppliers.detail.reliability') }}</div>
                  <div class="summary-value">
                    <span :class="['badge', reliabilityClass]">{{ t(`suppliers.reliability.${supplier.reliability}`) }}</span>
                  </div>
                </div>
                <div class="summary-card">
                  <div class="info-label">{{ t('suppliers.detail.stockValue') }}</div>
                  <div class="summary-value">{{ formatMoney(supplier.stock_value) }}</div>
                </div>
                <div class="summary-card">
                  <div class="info-label">{{ t('suppliers.detail.lowStockCount') }}</div>
                  <div class="summary-value" :class="{ danger: supplier.low_stock_count > 0 }">{{ supplier.low_stock_count }}</div>
                </div>
              </div>

              <h5 class="section-title">{{ t('suppliers.detail.contact') }}</h5>
              <div class="info-grid">
                <div class="info-item">
                  <div class="info-label">{{ t('suppliers.detail.contactName') }}</div>
                  <div class="info-value">{{ supplier.contact_name }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('suppliers.detail.email') }}</div>
                  <div class="info-value"><a :href="`mailto:${supplier.email}`">{{ supplier.email }}</a></div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('suppliers.detail.phone') }}</div>
                  <div class="info-value">{{ supplier.phone }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('suppliers.detail.location') }}</div>
                  <div class="info-value">{{ supplier.city }}, {{ supplier.country }}</div>
                </div>
              </div>

              <h5 class="section-title">{{ t('suppliers.detail.suppliedItems') }} ({{ items.length }})</h5>
              <!-- Some suppliers only cover demand-forecast SKUs and stock no inventory -->
              <div v-if="items.length === 0" class="state-message empty">{{ t('suppliers.detail.noItems') }}</div>
              <div v-else class="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>{{ t('suppliers.detail.sku') }}</th>
                      <th>{{ t('suppliers.detail.itemName') }}</th>
                      <th>{{ t('suppliers.detail.warehouse') }}</th>
                      <th>{{ t('suppliers.detail.onHand') }}</th>
                      <th>{{ t('suppliers.detail.reorderPoint') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in items" :key="item.id" :class="{ 'low-stock': isLowStock(item) }">
                      <td><strong>{{ item.sku }}</strong></td>
                      <td>{{ translateProductName(item.name) }}</td>
                      <td>{{ translateWarehouse(item.location) }}</td>
                      <td>
                        <strong>{{ item.quantity_on_hand }}</strong>
                        <span v-if="isLowStock(item)" class="badge danger low-badge">{{ t('suppliers.detail.lowStock') }}</span>
                      </td>
                      <td>{{ item.reorder_point }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="close">{{ t('common.close') }}</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { api } from '../api'
import { useI18n } from '../composables/useI18n'
import { formatCurrencyWithDecimals } from '../utils/currency'

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  supplierId: { type: String, default: null }
})
const emit = defineEmits(['close'])

const { t, currentCurrency, translateProductName, translateWarehouse } = useI18n()

const supplier = ref(null)
const loading = ref(false)
const error = ref(null)

const items = computed(() => supplier.value?.items || [])

const statusClass = computed(() => (supplier.value?.status === 'active' ? 'success' : 'warning'))
const reliabilityClass = computed(() => {
  const map = { high: 'success', medium: 'warning', low: 'danger' }
  return map[supplier.value?.reliability] || 'info'
})

const isLowStock = (item) => item.quantity_on_hand <= item.reorder_point
const formatRate = (rate) => (typeof rate === 'number' && Number.isFinite(rate) ? `${rate.toFixed(1)}%` : '-')
// Money is held in USD; conversion happens only when formatting
const formatMoney = (usd) => formatCurrencyWithDecimals(usd || 0, currentCurrency.value, 2)

// Guards against a slow earlier response overwriting a newer supplier
let requestToken = 0

const load = async () => {
  const token = ++requestToken
  supplier.value = null
  error.value = null
  if (!props.supplierId) return
  loading.value = true
  try {
    const data = await api.getSupplier(props.supplierId)
    if (token === requestToken) supplier.value = data
  } catch (err) {
    if (token !== requestToken) return
    error.value = err.response?.status === 404
      ? t('suppliers.detailLoadError') + ' (404)'
      : t('suppliers.detailLoadError')
    console.error('Failed to load supplier:', err)
  } finally {
    if (token === requestToken) loading.value = false
  }
}

const close = () => emit('close')

const onKeydown = (e) => {
  if (e.key === 'Escape' && props.isOpen) close()
}

watch(() => [props.isOpen, props.supplierId], ([open]) => {
  if (open) load()
}, { immediate: true })

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.modal-overlay {
  z-index: 2000;
}

.modal-container {
  max-width: 760px;
  width: calc(100vw - 32px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-title {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
  margin: 0;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
}

.supplier-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding-bottom: var(--space-5);
  border-bottom: 1px solid var(--color-border);
  margin-bottom: var(--space-5);
}

.supplier-name {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-text);
  margin: 0 0 var(--space-1) 0;
}

.supplier-id {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-6);
}

.summary-card,
.info-item {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-4);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.summary-value {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-text);
}

.summary-value.danger {
  color: var(--color-danger);
}

.summary-sub {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.section-title {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-text);
  margin: 0 0 var(--space-3) 0;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-6);
}

.info-label {
  font-size: var(--text-xs);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
}

.info-value {
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.info-value a {
  color: var(--color-primary-hover);
}

.table-container table {
  min-width: 560px;
}

tr.low-stock td {
  background: #fef2f2;
}

.low-badge {
  margin-left: var(--space-2);
}

.state-message {
  text-align: center;
  color: var(--color-text-muted);
  padding: var(--space-8) 0;
}

.state-message.empty {
  padding: var(--space-5);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-md);
}

.error-message {
  padding: var(--space-3) var(--space-4);
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: var(--radius-md);
  color: #991b1b;
  font-size: var(--text-base);
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-active .modal-container,
.modal-leave-active .modal-container {
  transition: transform 0.2s ease;
}

.modal-enter-from .modal-container,
.modal-leave-to .modal-container {
  transform: scale(0.95);
}

@media (max-width: 767px) {
  .modal-header,
  .modal-body {
    padding: var(--space-4);
  }

  .modal-footer {
    padding: var(--space-3) var(--space-4);
  }
}
</style>
