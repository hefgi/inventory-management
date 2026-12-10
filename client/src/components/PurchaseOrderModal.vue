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
                  <label for="po-supplier">Supplier name</label>
                  <input id="po-supplier" v-model="form.supplier_name" type="text" maxlength="120" required />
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
                  <label for="po-date">Expected delivery date</label>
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
              <button type="button" class="btn-secondary" @click="close">Cancel</button>
              <button type="submit" class="btn-primary" :disabled="submitting || !isValid">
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
                    <div class="info-value"><span class="badge">{{ purchaseOrder.status }}</span></div>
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
                    <div class="info-label">Supplier</div>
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
              <button type="button" class="btn-secondary" @click="close">Close</button>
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

const { currentCurrency, translateProductName } = useI18n()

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

const resetForm = () => {
  const delivery = new Date()
  delivery.setDate(delivery.getDate() + DEFAULT_LEAD_DAYS)
  form.value = {
    supplier_name: '',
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
    const po = await api.createPurchaseOrder({
      backlog_item_id: props.backlogItem.id,
      supplier_name: form.value.supplier_name.trim(),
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
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 1rem;
}

.modal-container {
  background: white;
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15);
  max-width: 640px;
  width: 100%;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.modal-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.025em;
}

.close-button {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.close-button:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 2rem;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1.25rem;
  margin-bottom: 1.5rem;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.info-label {
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
}

.info-value {
  font-size: 0.938rem;
  color: #0f172a;
  font-weight: 500;
}

.info-value.mono {
  font-family: 'Monaco', 'Courier New', monospace;
  color: #2563eb;
}

.info-value.danger {
  color: #dc2626;
  font-weight: 700;
}

.info-value.notes {
  white-space: pre-wrap;
  margin-top: 0.375rem;
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.625rem;
  border-radius: 6px;
  background: #dbeafe;
  color: #1e40af;
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: capitalize;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
  padding-top: 1.5rem;
  border-top: 1px solid #e2e8f0;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.form-field.full {
  grid-column: 1 / -1;
}

.form-field label {
  font-size: 0.813rem;
  font-weight: 600;
  color: #334155;
}

.form-field input,
.form-field textarea {
  padding: 0.625rem 0.75rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 0.875rem;
  font-family: inherit;
  color: #0f172a;
  background: white;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.form-field textarea {
  resize: vertical;
}

.form-field input:focus,
.form-field textarea:focus {
  outline: none;
  border-color: #64748b;
  box-shadow: 0 0 0 3px rgba(100, 116, 139, 0.15);
}

.total-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 1.5rem;
  padding: 1rem 1.25rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}

.total-value {
  font-size: 1.25rem;
  font-weight: 700;
  color: #0f172a;
}

.notes-block {
  margin-top: 1.5rem;
}

.state-message {
  text-align: center;
  color: #64748b;
  padding: 2rem 0;
}

.error-message {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 8px;
  color: #991b1b;
  font-size: 0.875rem;
}

.modal-footer {
  padding: 1.5rem;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-secondary,
.btn-primary {
  padding: 0.625rem 1.25rem;
  border-radius: 8px;
  font-weight: 500;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}

.btn-secondary {
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #334155;
}

.btn-secondary:hover {
  background: #e2e8f0;
  border-color: #cbd5e1;
}

.btn-primary {
  background: #0f172a;
  border: 1px solid #0f172a;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #1e293b;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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
