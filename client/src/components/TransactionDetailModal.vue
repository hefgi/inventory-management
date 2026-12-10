<template>
  <BaseModal :open="isOpen && !!transaction" max-width="480px" @close="close" v-slot="{ titleId }">
    <div class="modal-header">
      <h3 :id="titleId" class="modal-title">{{ t('finance.transactions.detailTitle') }}</h3>
      <button type="button" class="close-button" :aria-label="t('common.close')" @click="close">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M15 5L5 15M5 5L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </button>
    </div>

    <div class="modal-body">
      <dl v-if="transaction" class="detail-list">
        <div v-for="row in rows" :key="row.key" class="detail-row">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
    </div>
  </BaseModal>
</template>

<script setup>
import { computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useI18n } from '../composables/useI18n'
import { formatCurrency } from '../utils/currency'
import { formatTransactionId } from '../utils/transactions'

const props = defineProps({
  isOpen: { type: Boolean, required: true },
  transaction: { type: Object, default: null }
})

const emit = defineEmits(['close'])

const { t, currentLocale, currentCurrency } = useI18n()

// Dates arrive as 'YYYY-MM-DD'; parse as local midnight so the day never
// shifts with the viewer's timezone, and show '-' when the value is invalid.
const formatDate = (value) => {
  if (!value) return '-'
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value)
  if (isNaN(date.getTime())) return '-'
  return date.toLocaleDateString(currentLocale.value === 'ja' ? 'ja-JP' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

const rows = computed(() => {
  const tx = props.transaction
  if (!tx) return []
  const list = [
    { key: 'id', label: t('finance.transactions.id'), value: formatTransactionId(tx.id) },
    { key: 'description', label: t('finance.transactions.description'), value: tx.description || '-' },
    { key: 'vendor', label: t('finance.transactions.vendor'), value: tx.vendor || '-' },
    { key: 'date', label: t('finance.transactions.date'), value: formatDate(tx.date) },
    {
      key: 'amount',
      label: t('finance.transactions.amount'),
      // Amounts are stored in USD; formatCurrency converts for JPY
      value: Number.isFinite(tx.amount) ? formatCurrency(tx.amount, currentCurrency.value) : '-'
    }
  ]
  // Optional fields: only shown when the API provides them
  if (tx.category) list.push({ key: 'category', label: t('finance.transactions.category'), value: tx.category })
  if (tx.type) list.push({ key: 'type', label: t('finance.transactions.type'), value: tx.type })
  return list
})

const close = () => emit('close')
</script>

<style scoped>
.modal-title {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
}

.detail-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.detail-row {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.detail-row dt {
  font-size: var(--text-xs);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
}

.detail-row dd {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text);
  overflow-wrap: anywhere;
}

@media (max-width: 767px) {
  .modal-header,
  .modal-body {
    padding: var(--space-4);
  }
}
</style>
