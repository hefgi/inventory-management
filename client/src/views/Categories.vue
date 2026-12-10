<template>
  <div class="categories">
    <div class="page-header">
      <h2>{{ t('categoriesPage.title') }}</h2>
      <p>{{ t('categoriesPage.description') }}</p>
    </div>

    <div v-if="loading" class="loading">{{ t('categoriesPage.loading') }}</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="rows.length === 0" class="loading">{{ t('categoriesPage.noData') }}</div>
    <div v-else>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">{{ t('categoriesPage.stats.categories') }}</div>
          <div class="stat-value">{{ topLevelRows.length }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t('categoriesPage.stats.stockValue') }}</div>
          <div class="stat-value">{{ formatMoney(totalValue) }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t('categoriesPage.stats.totalUnits') }}</div>
          <div class="stat-value">{{ totalUnits.toLocaleString() }}</div>
        </div>
        <div class="stat-card" :class="{ warning: totalLowStock > 0 }">
          <div class="stat-label">{{ t('categoriesPage.stats.lowStock') }}</div>
          <div class="stat-value">{{ totalLowStock }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t('categoriesPage.table.title') }}</h3>
        </div>
        <div class="table-container">
          <table class="categories-table">
            <thead>
              <tr>
                <th>{{ t('categoriesPage.table.category') }}</th>
                <th class="num">{{ t('categoriesPage.table.items') }}</th>
                <th class="num">{{ t('categoriesPage.table.units') }}</th>
                <th class="num">{{ t('categoriesPage.table.stockValue') }}</th>
                <th>{{ t('categoriesPage.table.share') }}</th>
                <th class="num">{{ t('categoriesPage.table.targetMargin') }}</th>
                <th>{{ t('categoriesPage.table.reorderPolicy') }}</th>
                <th class="num">{{ t('categoriesPage.table.lowStock') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in rows"
                :key="row.category.id"
                class="category-row"
                :class="{ selected: row.category.id === selectedId, child: row.depth > 0 }"
                tabindex="0"
                role="button"
                :aria-pressed="String(row.category.id === selectedId)"
                @click="selectCategory(row.category.id)"
                @keydown.enter.prevent="selectCategory(row.category.id)"
                @keydown.space.prevent="selectCategory(row.category.id)"
              >
                <td>
                  <div class="name-cell" :class="{ indented: row.depth > 0 }">
                    <span :class="row.depth > 0 ? 'name-sub' : 'name-top'">{{ categoryName(row.category) }}</span>
                    <span class="name-desc">{{ categoryDescription(row.category) }}</span>
                  </div>
                </td>
                <td class="num">{{ row.category.item_count }}</td>
                <td class="num">{{ row.category.total_units.toLocaleString() }}</td>
                <td class="num">{{ formatMoney(row.category.stock_value) }}</td>
                <td>
                  <div class="share">
                    <div class="share-track">
                      <div class="share-fill" :style="{ width: row.sharePct + '%' }"></div>
                    </div>
                    <span class="share-text">{{ row.sharePct.toFixed(1) }}%</span>
                  </div>
                </td>
                <td class="num">{{ row.category.target_margin_pct.toFixed(1) }}%</td>
                <td>
                  <span class="badge" :class="policyClass(row.category.reorder_policy)">
                    {{ policyLabel(row.category.reorder_policy) }}
                  </span>
                </td>
                <td class="num">
                  <span :class="{ 'low-stock-count': row.category.low_stock_count > 0 }">
                    {{ row.category.low_stock_count }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Breakdown for the selected category -->
      <div v-if="selectedId" ref="detailPanel" class="card detail-card">
        <div v-if="detailLoading" class="loading">{{ t('categoriesPage.detail.loading') }}</div>
        <div v-else-if="detailError" class="error">{{ detailError }}</div>
        <template v-else-if="detail">
          <div class="card-header">
            <div>
              <h3 class="card-title">{{ categoryName(detail) }}</h3>
              <div v-if="detail.parent" class="parent-link">
                {{ t('categoriesPage.detail.parentCategory') }}:
                <button type="button" class="link-button" @click="selectCategory(detail.parent.id)">
                  {{ categoryName(detail.parent) }}
                </button>
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" @click="clearSelection">
              {{ t('categoriesPage.detail.close') }}
            </button>
          </div>

          <p class="detail-description">{{ categoryDescription(detail) }}</p>

          <div class="detail-facts">
            <div class="fact">
              <div class="fact-label">{{ t('categoriesPage.detail.reorderPolicy') }}</div>
              <div class="fact-value">
                <span class="badge" :class="policyClass(detail.reorder_policy)">{{ policyLabel(detail.reorder_policy) }}</span>
              </div>
            </div>
            <div class="fact">
              <div class="fact-label">{{ t('categoriesPage.detail.targetMargin') }}</div>
              <div class="fact-value">{{ detail.target_margin_pct.toFixed(1) }}%</div>
            </div>
            <div class="fact">
              <div class="fact-label">{{ t('categoriesPage.table.stockValue') }}</div>
              <div class="fact-value">{{ formatMoney(detail.stock_value) }}</div>
            </div>
            <div class="fact">
              <div class="fact-label">{{ t('categoriesPage.table.lowStock') }}</div>
              <div class="fact-value" :class="{ 'low-stock-count': detail.low_stock_count > 0 }">{{ detail.low_stock_count }}</div>
            </div>
          </div>

          <div class="breakdown-grid">
            <section v-if="warehouseRows.length > 0" class="breakdown">
              <h4 class="breakdown-title">{{ t('categoriesPage.detail.byWarehouse') }}</h4>
              <div v-for="w in warehouseRows" :key="w.warehouse" class="bar-row">
                <div class="bar-row-head">
                  <span>{{ translateWarehouse(w.warehouse) }}</span>
                  <span class="muted">{{ formatMoney(w.stock_value) }} ({{ w.pct.toFixed(1) }}%)</span>
                </div>
                <div class="share-track">
                  <div class="share-fill" :style="{ width: w.pct + '%' }"></div>
                </div>
                <div class="bar-row-sub muted">
                  {{ t('categoriesPage.detail.itemCount', { count: w.item_count }) }} / {{ w.total_units.toLocaleString() }} {{ t('categoriesPage.table.units') }}
                </div>
              </div>
            </section>

            <section v-if="subcategoryRows.length > 0" class="breakdown">
              <h4 class="breakdown-title">{{ t('categoriesPage.detail.subcategories') }}</h4>
              <div v-for="s in subcategoryRows" :key="s.category.id" class="bar-row">
                <div class="bar-row-head">
                  <button type="button" class="link-button" @click="selectCategory(s.category.id)">
                    {{ categoryName(s.category) }}
                  </button>
                  <span class="muted">{{ formatMoney(s.category.stock_value) }} ({{ s.pct.toFixed(1) }}%)</span>
                </div>
                <div class="share-track">
                  <div class="share-fill alt" :style="{ width: s.pct + '%' }"></div>
                </div>
                <div class="bar-row-sub muted">
                  {{ t('categoriesPage.detail.itemCount', { count: s.category.item_count }) }} / {{ s.category.total_units.toLocaleString() }} {{ t('categoriesPage.table.units') }}
                </div>
              </div>
            </section>
          </div>

          <h4 class="breakdown-title items-title">{{ t('categoriesPage.detail.items') }}</h4>
          <div v-if="detail.items.length === 0" class="loading">{{ t('categoriesPage.detail.noItems') }}</div>
          <div v-else class="table-container">
            <table>
              <thead>
                <tr>
                  <th>{{ t('categoriesPage.detail.sku') }}</th>
                  <th>{{ t('categoriesPage.detail.name') }}</th>
                  <th>{{ t('categoriesPage.detail.subcategory') }}</th>
                  <th>{{ t('categoriesPage.detail.warehouse') }}</th>
                  <th class="num">{{ t('categoriesPage.detail.quantity') }}</th>
                  <th class="num">{{ t('categoriesPage.detail.value') }}</th>
                  <th>{{ t('categoriesPage.detail.status') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in detail.items" :key="item.id">
                  <td class="mono">{{ item.sku }}</td>
                  <td>{{ translateProductName(item.name) }}</td>
                  <td>{{ item.subcategory ? subcategoryLabel(item) : '-' }}</td>
                  <td>{{ translateWarehouse(item.warehouse) }}</td>
                  <td class="num">{{ item.quantity_on_hand.toLocaleString() }}</td>
                  <td class="num">{{ formatMoney(item.quantity_on_hand * item.unit_cost) }}</td>
                  <td>
                    <span class="badge" :class="isLowStock(item) ? 'danger' : 'success'">
                      {{ isLowStock(item) ? t('categoriesPage.detail.lowStock') : t('categoriesPage.detail.ok') }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
      <p v-else class="select-prompt">{{ t('categoriesPage.detail.selectPrompt') }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { api } from '../api'
import { useFilters } from '../composables/useFilters'
import { useI18n } from '../composables/useI18n'
import { useCategories } from '../composables/useCategories'
import { formatCurrency } from '../utils/currency'

const { t, currentCurrency, translateProductName, translateWarehouse } = useI18n()
const { categoryName, categoryDescription, policyLabel } = useCategories()
// Only warehouse (API) and category (client-side) apply; categories have no time dimension
const { selectedLocation, selectedCategory, getCurrentFilters } = useFilters()

const loading = ref(true)
const error = ref(null)
const allCategories = ref([])

const selectedId = ref(null)
const detail = ref(null)
const detailLoading = ref(false)
const detailError = ref(null)
const detailPanel = ref(null)

const formatMoney = (usd) => formatCurrency(usd, currentCurrency.value)

const isLowStock = (item) => item.quantity_on_hand <= item.reorder_point

const policyClass = (policy) => {
  if (policy === 'reorder_point') return 'info'
  if (policy === 'min_max') return 'success'
  return 'warning'
}

const categoriesById = computed(() => {
  const map = new Map()
  for (const c of allCategories.value) map.set(c.id, c)
  return map
})

// Item sub-category label: translate through the category record when it is known
const subcategoryLabel = (item) => {
  const cat = categoriesById.value.get(item.category_id)
  return cat ? categoryName(cat) : item.subcategory
}

// Top-level categories, narrowed by the global category filter (lowercase top-level name)
const topLevel = computed(() => {
  const filter = selectedCategory.value
  return allCategories.value.filter(
    (c) => c.parent_id === null && (filter === 'all' || c.name.toLowerCase() === filter)
  )
})

// Parent totals already include their sub-categories, so grand totals use top-level rows only
const totalValue = computed(() => topLevel.value.reduce((sum, c) => sum + c.stock_value, 0))
const totalUnits = computed(() => topLevel.value.reduce((sum, c) => sum + c.total_units, 0))
const totalLowStock = computed(() => topLevel.value.reduce((sum, c) => sum + c.low_stock_count, 0))

const toPct = (value, total) => (total > 0 ? (value / total) * 100 : 0)

// Tree order: each parent followed by its sub-categories
const rows = computed(() => {
  const result = []
  for (const parent of topLevel.value) {
    result.push({ category: parent, depth: 0, sharePct: toPct(parent.stock_value, totalValue.value) })
    for (const subId of parent.subcategory_ids) {
      const sub = categoriesById.value.get(subId)
      if (sub) result.push({ category: sub, depth: 1, sharePct: toPct(sub.stock_value, totalValue.value) })
    }
  }
  return result
})

const topLevelRows = computed(() => rows.value.filter((r) => r.depth === 0))

// Bars in the detail panel are relative to the selected category's own value
const warehouseRows = computed(() => {
  if (!detail.value) return []
  return detail.value.warehouses.map((w) => ({ ...w, pct: toPct(w.stock_value, detail.value.stock_value) }))
})

const subcategoryRows = computed(() => {
  if (!detail.value) return []
  return detail.value.subcategories.map((s) => ({ category: s, pct: toPct(s.stock_value, detail.value.stock_value) }))
})

// Guards against out-of-order responses when selection/filters change quickly
let detailRequest = 0

const loadDetail = async () => {
  if (!selectedId.value) {
    detail.value = null
    return
  }
  const requestId = ++detailRequest
  detailLoading.value = true
  detailError.value = null
  try {
    const result = await api.getCategory(selectedId.value, getCurrentFilters())
    if (requestId !== detailRequest) return
    detail.value = result
  } catch (err) {
    if (requestId !== detailRequest) return
    detail.value = null
    detailError.value = t('categoriesPage.detail.loadError', { message: err.message })
    console.error('Error loading category detail:', err)
  } finally {
    if (requestId === detailRequest) detailLoading.value = false
  }
}

const selectCategory = async (id) => {
  selectedId.value = id
  await loadDetail()
  await nextTick()
  if (detailPanel.value) detailPanel.value.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

const clearSelection = () => {
  detailRequest++
  selectedId.value = null
  detail.value = null
  detailLoading.value = false
}

const loadData = async () => {
  try {
    loading.value = true
    error.value = null
    allCategories.value = await api.getCategories(getCurrentFilters())
  } catch (err) {
    error.value = t('categoriesPage.loadError', { message: err.message })
    console.error('Error loading categories:', err)
  } finally {
    loading.value = false
  }
}

onMounted(loadData)

// Warehouse change: refetch the list and, if a category is open, its breakdown
watch(selectedLocation, async () => {
  await loadData()
  if (selectedId.value) loadDetail()
})

// Category filter is client-side; drop the selection if it falls outside the filtered tree
watch(selectedCategory, () => {
  if (selectedId.value && !rows.value.some((r) => r.category.id === selectedId.value)) clearSelection()
})
</script>

<style scoped>
.num {
  text-align: right;
}

.muted {
  color: var(--color-text-muted);
}

.mono {
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: var(--text-sm);
}

.category-row {
  cursor: pointer;
}

.category-row.selected {
  background: #eff6ff;
}

.category-row:focus-visible {
  outline-offset: -2px;
}

.name-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 220px;
}

/* Sub-categories sit one step in from their parent */
.name-cell.indented {
  padding-left: var(--space-6);
  border-left: 2px solid var(--color-border);
  margin-left: var(--space-2);
}

.name-top {
  font-weight: 600;
}

.name-sub {
  font-weight: 500;
}

.name-desc {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  line-height: 1.4;
}

.share {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 140px;
}

.share-track {
  flex: 1;
  height: 8px;
  background: var(--color-surface-muted);
  border-radius: 999px;
  overflow: hidden;
}

.share-fill {
  height: 100%;
  background: var(--color-primary);
  border-radius: 999px;
}

.share-fill.alt {
  background: #6366f1;
}

.share-text {
  width: 48px;
  text-align: right;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.low-stock-count {
  color: #ea580c;
  font-weight: 600;
}

.detail-card {
  margin-top: var(--space-6);
}

.parent-link {
  margin-top: var(--space-1);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.link-button {
  background: none;
  border: none;
  padding: 0;
  font: inherit;
  color: var(--color-primary-hover);
  cursor: pointer;
  text-align: left;
}

.link-button:hover {
  text-decoration: underline;
}

.detail-description {
  color: var(--color-text-muted);
  margin-bottom: var(--space-4);
}

.detail-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-6);
}

.fact {
  padding: var(--space-3) var(--space-4);
  background: var(--color-surface-muted);
  border-radius: var(--radius-md);
}

.fact-label {
  font-size: var(--text-xs);
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
  margin-bottom: var(--space-1);
}

.fact-value {
  font-weight: 600;
}

.breakdown-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: var(--space-6);
  margin-bottom: var(--space-6);
}

.breakdown-title {
  font-size: var(--text-base);
  font-weight: 600;
  margin-bottom: var(--space-3);
}

.items-title {
  margin-top: var(--space-2);
}

.bar-row {
  margin-bottom: var(--space-4);
}

.bar-row-head {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-1);
  font-size: var(--text-sm);
}

.bar-row-sub {
  margin-top: var(--space-1);
  font-size: var(--text-xs);
}

.select-prompt {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  text-align: center;
}
</style>
