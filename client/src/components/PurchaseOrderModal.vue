<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="isOpen && backlogItem" class="modal-overlay" @click="close">
        <div class="modal-container" @click.stop>
          <div class="modal-header">
            <h3 class="modal-title">{{ mode === 'view' ? 'Purchase Order' : 'Create Purchase Order' }}</h3>
            <button class="close-button" @click="close" aria-label="Close">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M15 5L5 15M5 5L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>

          <form v-if="mode !== 'view'" class="modal-form" @submit.prevent="submit">
            <div class="modal-body">
              <div class="info-grid">
                <div class="info-item">
                  <div class="info-label">Order ID</div>
                  <div class="info-value mono">{{ backlogItem.order_id }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">SKU</div>
                  <div class="info-value mono">{{ backlogItem.item_sku }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">Item</div>
                  <div class="info-value">{{ translateProductName(backlogItem.item_name) }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">Shortage</div>
                  <div class="info-value danger">{{ shortage }} units</div>
                </div>
              </div>

              <div class="form-grid">
                <div class="form-field full">
                  <label for="po-supplier">{{ t('purchaseOrder.supplierName') }}</label>
                  <input id="po-supplier" v-model="form.supplier_name" type="text" maxlength="120" required />
                  <small v-if="suggestedSupplierId && usesSuggestedSupplier" class="field-hint">
                    {{ t('purchaseOrder.supplierLeadTime', { count: backlogItem.supplier_lead_time_days }) }}
                  </small>
                  <small v-else-if="suggestedSupplierId" class="field-hint">
                    {{ t('purchaseOrder.customSupplierHint', { name: backlogItem.supplier_name }) }}
                  </small>
                </div>
                <div class="form-field">
                  <label for="po-quantity">Quantity</label>
                  <input id="po-quantity" v-model.number="form.quantity" type="number" min="1" step="1" required />
                </div>
                <div class="form-field">
                  <label for="po-cost">Unit cost (USD)</label>
                  <input id="po-cost" v-model.number="form.unit_cost" type="number" min="0" step="0.01" required />
                </div>
                <div class="form-field full">
                  <label for="po-date">{{ t('purchaseOrder.expectedDelivery') }}</label>
                  <input id="po-date" v-model="form.expected_delivery_date" type="date" required />
                </div>
                <div class="form-field full">
                  <label for="po-notes">Notes</label>
                  <textarea id="po-notes" v-model="form.notes" rows="3"></textarea>
                </div>
              </div>

              <div class="total-row">
                <span class="info-label">Total</span>
                <span class="total-value">{{ formatTotal(formTotal) }}</span>
              </div>

              <div v-if="error" class="error-message" role="alert">{{ error }}</div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="close">Cancel</button>
              <button type="submit" class="btn btn-primary" :disabled="submitting || !isValid">
                {{ submitting ? 'Creating...' : 'Create PO' }}
              </button>
            </div>
          </form>

          <template v-else>
            <div class="modal-body">
              <div v-if="loading" class="state-message">Loading purchase order...</div>
              <div v-else-if="error" class="error-message" role="alert">{{ error }}</div>
              <template v-else-if="purchaseOrder">
                <div class="info-grid">
                  <div class="info-item">
                    <div class="info-label">PO ID</div>
                    <div class="info-value mono">{{ purchaseOrder.id }}</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">Status</div>
                    <div class="info-value"><span class="badge info">{{ purchaseOrder.status }}</span></div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">Order ID</div>
                    <div class="info-value mono">{{ backlogItem.order_id }}</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">SKU</div>
                    <div class="info-value mono">{{ backlogItem.item_sku }}</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">Item</div>
                    <div class="info-value">{{ translateProductName(backlogItem.item_name) }}</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">{{ t('purchaseOrder.supplier') }}</div>
                    <div class="info-value">{{ purchaseOrder.supplier_name }}</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">Quantity</div>
                    <div class="info-value">{{ purchaseOrder.quantity }} units</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">Unit cost</div>
                    <div class="info-value">{{ formatUnit(purchaseOrder.unit_cost) }}</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">Expected delivery</div>
                    <div class="info-value">{{ formatDate(purchaseOrder.expected_delivery_date) }}</div>
                  </div>
                  <div class="info-item">
                    <div class="info-label">Created</div>
                    <div class="info-value">{{ formatDate(purchaseOrder.created_date) }}</div>
                  </div>
                </div>

                <div class="total-row">
                  <span class="info-label">Total</span>
                  <span class="total-value">{{ formatTotal(viewTotal) }}</span>
                </div>

                <div v-if="purchaseOrder.notes" class="notes-block">
                  <div class="info-label">Notes</div>
                  <div class="info-value notes">{{ purchaseOrder.notes }}</div>
                </div>
              </template>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="close">Close</button>
            </div>
          </template>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { api } from '../api'
import { useI18n } from '../composables/useI18n'
import { formatCurrency, formatCurrencyWithDecimals } from '../utils/currency'

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  backlogItem: { type: Object, default: null },
  mode: { type: String, default: 'create' } // 'create' | 'view'
})

const emit = defineEmits(['close', 'po-created'])

const { t, currentCurrency, translateProductName } = useI18n()

const DEFAULT_LEAD_DAYS = 14

const form = ref({
  supplier_name: '',
  quantity: 1,
  unit_cost: null,
  expected_delivery_date: '',
  notes: ''
})
const submitting = ref(false)
const loading = ref(false)
const error = ref(null)
const purchaseOrder = ref(null)

const shortage = computed(() => {
  if (!props.backlogItem) return 0
  return Math.max(props.backlogItem.quantity_needed - props.backlogItem.quantity_available, 0)
})

// Local-time YYYY-MM-DD (toISOString would shift the day in non-UTC zones)
const toDateInput = (date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Supplier suggested by the backlog item (null when the item has none)
const suggestedSupplierId = computed(() => props.backlogItem?.supplier_id || null)

// True while the typed name still matches the suggested supplier. Only then do we
// send supplier_id; an edited name is treated as a free-text supplier.
const usesSuggestedSupplier = computed(() => {
  return !!suggestedSupplierId.value &&
    form.value.supplier_name.trim() === (props.backlogItem.supplier_name || '')
})

const resetForm = () => {
  const delivery = new Date()
  // Default delivery = today + supplier lead time; fall back if missing/invalid
  const lead = Number(props.backlogItem?.supplier_lead_time_days)
  const leadDays = suggestedSupplierId.value && Number.isFinite(lead) && lead >= 0 ? lead : DEFAULT_LEAD_DAYS
  delivery.setDate(delivery.getDate() + leadDays)
  form.value = {
    supplier_name: suggestedSupplierId.value ? props.backlogItem.supplier_name || '' : '',
    quantity: Math.max(shortage.value, 1),
    unit_cost: null,
    expected_delivery_date: toDateInput(delivery),
    notes: ''
  }
}

const isValid = computed(() => {
  const f = form.value
  const date = new Date(f.expected_delivery_date)
  return (
    f.supplier_name.trim().length > 0 &&
    Number.isInteger(f.quantity) && f.quantity > 0 &&
    typeof f.unit_cost === 'number' && Number.isFinite(f.unit_cost) && f.unit_cost >= 0 &&
    !isNaN(date.getTime())
  )
})

const formTotal = computed(() => {
  const { quantity, unit_cost } = form.value
  if (typeof quantity !== 'number' || typeof unit_cost !== 'number') return 0
  return quantity * unit_cost
})

const viewTotal = computed(() => {
  if (!purchaseOrder.value) return 0
  return purchaseOrder.value.quantity * purchaseOrder.value.unit_cost
})

const formatTotal = (amount) => formatCurrency(amount, currentCurrency.value)
const formatUnit = (amount) => formatCurrencyWithDecimals(amount, currentCurrency.value, 2)

const formatDate = (value) => {
  if (!value) return 'N/A'
  const date = new Date(value)
  if (isNaN(date.getTime())) return 'N/A'
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
}

// FastAPI returns detail as a string (404/409) or an array of validation errors (422)
const extractError = (err, fallback) => {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail.map(d => (typeof d === 'string' ? d : d.msg)).filter(Boolean).join('; ') || fallback
  }
  return fallback
}

const loadPurchaseOrder = async () => {
  loading.value = true
  try {
    purchaseOrder.value = await api.getPurchaseOrderByBacklogItem(props.backlogItem.id)
  } catch (err) {
    error.value = extractError(err, 'Failed to load purchase order')
    console.error('Failed to load purchase order:', err)
  } finally {
    loading.value = false
  }
}

const submit = async () => {
  if (!isValid.value || submitting.value) return
  submitting.value = true
  error.value = null
  try {
    // Suggested supplier kept: send supplier_id (server sets the name). Otherwise free-text name.
    const supplierFields = usesSuggestedSupplier.value
      ? { supplier_id: suggestedSupplierId.value }
      : { supplier_name: form.value.supplier_name.trim() }
    const po = await api.createPurchaseOrder({
      backlog_item_id: props.backlogItem.id,
      ...supplierFields,
      quantity: form.value.quantity,
      unit_cost: form.value.unit_cost,
      expected_delivery_date: form.value.expected_delivery_date,
      notes: form.value.notes.trim()
    })
    emit('po-created', po)
  } catch (err) {
    error.value = extractError(err, 'Failed to create purchase order')
    console.error('Failed to create purchase order:', err)
  } finally {
    submitting.value = false
  }
}

const close = () => emit('close')

// Reset all state each time the modal opens
watch(() => props.isOpen, (open) => {
  if (!open) return
  error.value = null
  purchaseOrder.value = null
  submitting.value = false
  loading.value = false
  if (!props.backlogItem) return
  if (props.mode === 'view') {
    loadPurchaseOrder()
  } else {
    resetForm()
  }
}, { immediate: true })
</script>

<style scoped>
/* Base overlay/container/header/body/footer/close styles come from App.vue.
   Only modal-specific overrides live here. */
.modal-overlay {
  z-index: 2000;
}

.modal-container {
  max-width: 640px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* The create form wraps body + footer; keep it a flex child so the body scrolls */
.modal-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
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

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--space-5);
  margin-bottom: var(--space-6);
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.info-label,
.form-field label {
  font-size: var(--text-xs);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
}

.info-value {
  font-size: var(--text-base);
  color: var(--color-text);
  font-weight: 500;
}

.info-value.mono {
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  color: var(--color-primary-hover);
}

.info-value.danger {
  color: var(--danger-text);
  font-weight: 600;
}

.info-value.notes {
  white-space: pre-wrap;
  margin-top: var(--space-1);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--space-4);
  padding-top: var(--space-6);
  border-top: 1px solid var(--color-border);
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.form-field.full {
  grid-column: 1 / -1;
}

/* Input look and focus ring come from the global form controls */
.form-field input,
.form-field textarea {
  width: 100%;
}

.field-hint {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.form-field textarea {
  resize: vertical;
}

.total-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--space-6);
  padding: var(--space-4) var(--space-5);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.total-value {
  font-size: var(--text-xl);
  font-weight: 600;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}

.notes-block {
  margin-top: var(--space-6);
}

.state-message {
  text-align: center;
  color: var(--color-text-muted);
  padding: var(--space-8) 0;
}

.error-message {
  margin-top: var(--space-4);
  padding: var(--space-3) var(--space-4);
  background: var(--danger-surface);
  border: 1px solid var(--danger-surface-border);
  border-radius: var(--radius-md);
  color: var(--danger-text);
  font-size: var(--text-base);
}

@media (max-width: 480px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}

/* Modal transition animations */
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
</style>
