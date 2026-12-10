<template>
  <div class="restocking">
    <div class="page-header">
      <h2>{{ t('restocking.title') }}</h2>
      <p>{{ t('restocking.description') }}</p>
    </div>

    <div v-if="loading" class="loading">{{ t('common.loading') }}</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else>
      <div class="card budget-card">
        <label class="budget-label" for="restock-budget">{{ t('restocking.budgetSlider') }}</label>
        <input
          id="restock-budget"
          class="budget-slider"
          type="range"
          min="0"
          :max="maxBudget"
          step="100"
          v-model.number="budget"
        />
        <div class="budget-scale">
          <span>{{ formatMoney(0) }}</span>
          <span>{{ formatMoney(maxBudget) }}</span>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card info">
          <div class="stat-label">{{ t('restocking.budget') }}</div>
          <div class="stat-value">{{ formatMoney(budget) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t('restocking.plannedSpend') }}</div>
          <div class="stat-value">{{ formatMoney(plannedSpend) }}</div>
        </div>
        <div class="stat-card success">
          <div class="stat-label">{{ t('restocking.remainingBudget') }}</div>
          <div class="stat-value">{{ formatMoney(remainingBudget) }}</div>
        </div>
      </div>

      <!-- Focus banner for deep links from the low-stock alerts panel (?sku=) -->
      <div
        v-if="focusSku"
        :class="['focus-banner', { 'is-missing': !focusCandidate }]"
        role="status"
      >
        <span class="focus-text">{{ focusMessage }}</span>
        <a href="#" class="focus-clear" @click.prevent="clearFocus">{{ t('restocking.focusClear') }}</a>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t('restocking.candidates') }} ({{ candidates.length }})</h3>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="!canSubmit"
            @click="placeOrder"
          >
            {{ submitting ? t('restocking.submitting') : t('restocking.placeOrder') }}
          </button>
        </div>

        <div v-if="submitError" class="error">{{ submitError }}</div>
        <div v-if="placedOrder" class="success-message">
          {{ t('restocking.orderPlaced', { orderNumber: placedOrder.order_number }) }}
          <router-link to="/orders">{{ t('restocking.viewOrders') }}</router-link>
        </div>

        <div v-if="candidates.length === 0" class="loading">{{ t('restocking.noCandidates') }}</div>
        <div v-else class="table-container">
          <table>
            <thead>
              <tr>
                <th class="col-check">{{ t('restocking.table.include') }}</th>
                <th class="col-sku">{{ t('restocking.table.sku') }}</th>
                <th>{{ t('restocking.table.itemName') }}</th>
                <th>{{ t('restocking.table.trend') }}</th>
                <th>{{ t('restocking.table.gap') }}</th>
                <th>{{ t('restocking.table.recommendedQty') }}</th>
                <th>{{ t('restocking.table.unitCost') }}</th>
                <th>{{ t('restocking.table.lineTotal') }}</th>
                <th>{{ t('restocking.table.supplier') }}</th>
                <th>{{ t('restocking.table.leadTime') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in candidates"
                :key="item.item_sku"
                :class="{ muted: qtyFor(item) === 0, focused: item.item_sku === focusSku }"
                :aria-current="item.item_sku === focusSku ? 'true' : null"
                :data-sku="item.item_sku"
              >
                <td class="col-check">
                  <!-- A row only counts as included when it gets units. Rows the
                       budget cannot reach show unticked and disabled; rows the
                       user excluded stay enabled so they can be ticked again. -->
                  <input
                    type="checkbox"
                    :checked="isIncluded(item)"
                    :disabled="isOutOfBudget(item)"
                    :aria-label="item.item_sku"
                    @change="toggleItem(item.item_sku)"
                  />
                </td>
                <td class="col-sku"><strong>{{ item.item_sku }}</strong></td>
                <td>{{ translateProductName(item.item_name) }}</td>
                <td>
                  <span :class="['badge', item.trend]">{{ t(`trends.${item.trend}`) }}</span>
                </td>
                <td>{{ item.gap }}</td>
                <td><strong>{{ qtyFor(item) }}</strong></td>
                <td>{{ formatMoney(item.unit_cost) }}</td>
                <td>{{ formatMoney(qtyFor(item) * item.unit_cost) }}</td>
                <td>{{ item.supplier_name || '-' }}</td>
                <td>{{ item.lead_time_days }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useI18n } from '../composables/useI18n'
import { useLowStockAlerts } from '../composables/useLowStockAlerts'
import { formatCurrencyWithDecimals } from '../utils/currency'

// Lower rank = bought first
const TREND_RANK = { increasing: 0, stable: 1, decreasing: 2 }

export default {
  name: 'Restocking',
  setup() {
    const { t, currentCurrency, translateProductName, translateWarehouse } = useI18n()
    const route = useRoute()
    const router = useRouter()
    const { alerts } = useLowStockAlerts()

    const loading = ref(true)
    const error = ref(null)
    const forecasts = ref([])
    const budget = ref(0)
    // SKUs the user unchecked; everything is included by default
    const excluded = ref([])
    const submitting = ref(false)
    const submitError = ref(null)
    const placedOrder = ref(null)

    // Money is always held in USD; conversion happens only when formatting
    const formatMoney = (usd) => formatCurrencyWithDecimals(usd, currentCurrency.value, 2)

    // Cost in integer cents to avoid float drift in budget arithmetic
    const toCents = (usd) => Math.round(usd * 100)

    // All items forecast above current demand, in priority order:
    // trend (increasing, stable, decreasing) then largest gap first.
    const candidates = computed(() => {
      return forecasts.value
        .map(f => ({ ...f, gap: f.forecasted_demand - f.current_demand }))
        .filter(f => f.gap > 0)
        .sort((a, b) => {
          const byTrend = (TREND_RANK[a.trend] ?? 3) - (TREND_RANK[b.trend] ?? 3)
          return byTrend !== 0 ? byTrend : b.gap - a.gap
        })
    })

    // Slider max: cost of covering every positive gap, rounded UP to nearest 100
    const maxBudget = computed(() => {
      const totalCents = candidates.value.reduce((sum, f) => sum + f.gap * toCents(f.unit_cost), 0)
      return Math.ceil(totalCents / 10000) * 100
    })

    // Recommendation: walk checked candidates in ranked order. Buy the full gap
    // while it fits the remaining budget. The first item whose full gap does not
    // fit gets as many units as still affordable (if any), and then we stop so
    // lower-ranked items never jump ahead of a higher-priority one.
    const recommendation = computed(() => {
      const qtyBySku = {}
      let remainingCents = toCents(budget.value)

      for (const item of candidates.value) {
        if (excluded.value.includes(item.item_sku)) continue
        const unitCents = toCents(item.unit_cost)
        if (unitCents <= 0) {
          qtyBySku[item.item_sku] = item.gap
          continue
        }
        const fullCents = item.gap * unitCents
        if (fullCents <= remainingCents) {
          qtyBySku[item.item_sku] = item.gap
          remainingCents -= fullCents
        } else {
          const partial = Math.floor(remainingCents / unitCents)
          if (partial > 0) {
            qtyBySku[item.item_sku] = partial
            remainingCents -= partial * unitCents
          }
          break
        }
      }
      return { qtyBySku, spentCents: toCents(budget.value) - remainingCents }
    })

    const qtyFor = (item) => recommendation.value.qtyBySku[item.item_sku] || 0
    const isExcluded = (item) => excluded.value.includes(item.item_sku)
    const isIncluded = (item) => !isExcluded(item) && qtyFor(item) > 0
    // Selected by the user but the budget ran out before reaching it
    const isOutOfBudget = (item) => !isExcluded(item) && qtyFor(item) === 0

    const plannedSpend = computed(() => recommendation.value.spentCents / 100)
    const remainingBudget = computed(() => (toCents(budget.value) - recommendation.value.spentCents) / 100)

    const orderLines = computed(() => {
      return candidates.value
        // Never send 0-quantity or user-excluded lines
        .filter(item => isIncluded(item))
        .map(item => ({ item_sku: item.item_sku, quantity: qtyFor(item) }))
    })

    // After an order is placed, the same plan cannot be submitted again until the
    // user changes the budget or the selection (which clears placedOrder below).
    const canSubmit = computed(() => orderLines.value.length > 0 && !submitting.value && !placedOrder.value)

    // Any change to the plan makes the success banner stale
    watch([budget, excluded], () => {
      placedOrder.value = null
    })

    const toggleItem = (sku) => {
      excluded.value = excluded.value.includes(sku)
        ? excluded.value.filter(s => s !== sku)
        : [...excluded.value, sku]
    }

    const loadForecasts = async () => {
      try {
        loading.value = true
        error.value = null
        forecasts.value = await api.getDemandForecasts()
        // Default budget: half of max, rounded to the slider step of 100
        budget.value = Math.round(maxBudget.value * 0.5 / 100) * 100
      } catch (err) {
        error.value = t('restocking.loadError') + ': ' + err.message
      } finally {
        loading.value = false
      }
    }

    const placeOrder = async () => {
      if (!canSubmit.value) return
      submitting.value = true
      submitError.value = null
      placedOrder.value = null
      try {
        placedOrder.value = await api.createRestockOrder({
          budget: budget.value, // always USD
          lines: orderLines.value
        })
      } catch (err) {
        // FastAPI sends a string for 400s but an array of objects for 422 validation errors
        const detail = err.response?.data?.detail
        submitError.value = typeof detail === 'string' ? detail : t('restocking.submitError')
      } finally {
        submitting.value = false
      }
    }

    // --- Focus from alert deep link (?sku=&warehouse=) ---
    const focusSku = computed(() => {
      const sku = route.query.sku
      return typeof sku === 'string' && sku ? sku : null
    })
    const focusCandidate = computed(() => candidates.value.find(c => c.item_sku === focusSku.value) || null)
    const focusAlert = computed(() => {
      const warehouse = route.query.warehouse
      return alerts.value.find(a => a.sku === focusSku.value && (!warehouse || a.warehouse === warehouse)) || null
    })
    const focusMessage = computed(() => {
      if (focusCandidate.value) return t('restocking.focusFound', { sku: focusSku.value })
      // Not a forecast candidate: explain why, using on-hand data from the alerts
      const a = focusAlert.value
      if (!a) return t('restocking.focusNotCandidateNoData', { sku: focusSku.value })
      return t('restocking.focusNotCandidate', {
        sku: a.sku,
        warehouse: translateWarehouse(a.warehouse),
        onHand: a.quantity_on_hand,
        reorderPoint: a.reorder_point
      })
    })
    const clearFocus = () => {
      const { sku, warehouse, ...rest } = route.query
      router.replace({ path: route.path, query: rest })
    }
    // Scroll the highlighted row into view once rows are rendered (after load,
    // and whenever the query changes while staying on the page)
    watch([focusSku, loading, () => candidates.value.length], async () => {
      if (loading.value || !focusCandidate.value) return
      await nextTick()
      const row = document.querySelector(`tr[data-sku="${CSS.escape(focusSku.value)}"]`)
      if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })

    onMounted(loadForecasts)

    return {
      t,
      loading,
      error,
      budget,
      maxBudget,
      excluded,
      candidates,
      plannedSpend,
      remainingBudget,
      canSubmit,
      submitting,
      submitError,
      placedOrder,
      formatMoney,
      qtyFor,
      isIncluded,
      isOutOfBudget,
      toggleItem,
      placeOrder,
      translateProductName,
      focusSku,
      focusCandidate,
      focusMessage,
      clearFocus
    }
  }
}
</script>

<style scoped>
.budget-card {
  padding: var(--space-5) var(--space-6);
}

.budget-label {
  display: block;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: var(--space-3);
}

.budget-slider {
  width: 100%;
  accent-color: var(--color-primary);
  cursor: pointer;
}

.budget-scale {
  display: flex;
  justify-content: space-between;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  margin-top: var(--space-1);
}

/* Table scrolls horizontally inside its card (.table-container) on narrow screens */
.table-container table {
  min-width: 980px;
}

.col-check {
  width: 70px;
  text-align: center;
}

.col-sku {
  white-space: nowrap;
}

.col-check input:disabled {
  cursor: not-allowed;
}

tr.muted td {
  color: var(--color-text-subtle);
}

tr.muted .badge {
  opacity: 0.6;
}

/* Success banner built from the success token (no dedicated tint token exists) */
.success-message {
  background: color-mix(in srgb, var(--color-success) 10%, var(--color-surface));
  border: 1px solid color-mix(in srgb, var(--color-success) 40%, var(--color-surface));
  color: var(--success-text);
  padding: var(--space-4);
  border-radius: var(--radius-md);
  margin: var(--space-4) 0;
  font-size: var(--text-base);
}

.success-message a {
  margin-left: var(--space-2);
  color: inherit;
  font-weight: 600;
}

/* Focus banner: info tint built from the primary token */
.focus-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  background: color-mix(in srgb, var(--color-primary) 8%, var(--color-surface));
  border: 1px solid color-mix(in srgb, var(--color-primary) 30%, var(--color-surface));
  color: var(--color-text);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  margin-bottom: var(--space-6);
  font-size: var(--text-base);
}

.focus-banner.is-missing {
  background: color-mix(in srgb, var(--color-warning) 10%, var(--color-surface));
  border-color: color-mix(in srgb, var(--color-warning) 40%, var(--color-surface));
}

.focus-clear {
  flex-shrink: 0;
  color: var(--color-primary-hover);
  font-weight: 600;
}

tbody tr.focused,
tbody tr.focused:hover {
  background: color-mix(in srgb, var(--color-primary) 10%, var(--color-surface));
}

tbody tr.focused td:first-child {
  box-shadow: inset 3px 0 0 var(--color-primary);
}

@media (max-width: 767px) {
  /* Let the card header wrap so the Place Order button never overflows */
  .card-header {
    flex-wrap: wrap;
  }
}
</style>
