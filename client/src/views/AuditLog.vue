<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { api } from '../api'
import { useI18n } from '../composables/useI18n'

const { t, currentLocale } = useI18n()

const items = ref([])
const total = ref(0)
const entityTypes = ref([])
const actions = ref([])
const loading = ref(false)
const error = ref(null)

const entityType = ref('all')
const action = ref('all')
const fromDate = ref('')
const toDate = ref('')
const page = ref(1)
const pageSize = ref(20)
const expanded = ref(new Set())

const pageSizes = [10, 20, 50]
const actionClass = { create: 'success', toggle: 'info', delete: 'danger' }

// Convert a yyyy-mm-dd input into an ISO datetime at local start/end of day.
// Returns undefined for empty or invalid input so the param is skipped.
const toIso = (value, endOfDay) => {
  if (!value) return undefined
  const d = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`)
  if (isNaN(d.getTime())) return undefined
  return d.toISOString()
}

// Guards against out-of-order responses overwriting newer ones
let requestId = 0

const loadData = async () => {
  const current = ++requestId
  loading.value = true
  error.value = null
  try {
    const data = await api.getAuditLog({
      entity_type: entityType.value,
      action: action.value,
      start: toIso(fromDate.value, false),
      end: toIso(toDate.value, true),
      page: page.value,
      page_size: pageSize.value
    })
    if (current !== requestId) return
    items.value = data.items || []
    total.value = data.total || 0
    entityTypes.value = data.entity_types || []
    actions.value = data.actions || []
    expanded.value = new Set()
  } catch (err) {
    if (current !== requestId) return
    error.value = t('auditLog.loadError', { message: err.message })
    console.error(err)
  } finally {
    if (current === requestId) loading.value = false
  }
}

// Filter or page size change: back to page 1. If already there, fetch directly;
// otherwise the page watcher below performs the fetch.
watch([entityType, action, fromDate, toDate, pageSize], () => {
  if (page.value !== 1) page.value = 1
  else loadData()
})
watch(page, loadData)
onMounted(loadData)

const hasFilters = computed(
  () => entityType.value !== 'all' || action.value !== 'all' || !!fromDate.value || !!toDate.value
)

const resetFilters = () => {
  entityType.value = 'all'
  action.value = 'all'
  fromDate.value = ''
  toDate.value = ''
}

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))
const rangeFrom = computed(() => (total.value === 0 ? 0 : (page.value - 1) * pageSize.value + 1))
const rangeTo = computed(() => Math.min(page.value * pageSize.value, total.value))

const locale = computed(() => (currentLocale.value === 'ja' ? 'ja-JP' : 'en-US'))

const formatTime = (iso) => {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleString(locale.value)
}

// Fall back to the raw value when the server sends a type/action we have no label for
const labelFor = (group, value) => {
  const key = `auditLog.${group}.${value}`
  const label = t(key)
  return label === key ? value : label
}

const toggleRow = (id) => {
  const next = new Set(expanded.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expanded.value = next
}

const isNil = (v) => v === null || v === undefined
const isComplex = (v) => typeof v === 'object' && v !== null
const formatValue = (v) => (isComplex(v) ? JSON.stringify(v, null, 2) : String(v))
</script>

<template>
  <div class="audit-log">
    <div class="page-header">
      <h2>{{ t('auditLog.title') }}</h2>
      <p>{{ t('auditLog.description') }}</p>
    </div>

    <div class="filter-row">
      <label class="field">
        <span class="field-label">{{ t('auditLog.filters.entityType') }}</span>
        <select v-model="entityType">
          <option value="all">{{ t('auditLog.filters.all') }}</option>
          <option v-for="type in entityTypes" :key="type" :value="type">
            {{ labelFor('entities', type) }}
          </option>
        </select>
      </label>
      <label class="field">
        <span class="field-label">{{ t('auditLog.filters.action') }}</span>
        <select v-model="action">
          <option value="all">{{ t('auditLog.filters.all') }}</option>
          <option v-for="a in actions" :key="a" :value="a">
            {{ labelFor('actions', a) }}
          </option>
        </select>
      </label>
      <label class="field">
        <span class="field-label">{{ t('auditLog.filters.from') }}</span>
        <input v-model="fromDate" type="date" :max="toDate || undefined" />
      </label>
      <label class="field">
        <span class="field-label">{{ t('auditLog.filters.to') }}</span>
        <input v-model="toDate" type="date" :min="fromDate || undefined" />
      </label>
      <button type="button" class="btn btn-secondary" :disabled="!hasFilters" @click="resetFilters">
        {{ t('auditLog.filters.reset') }}
      </button>
    </div>

    <div v-if="error" class="error" role="alert">{{ error }}</div>

    <div class="card table-card">
      <div v-if="loading && items.length === 0" class="loading">{{ t('auditLog.loading') }}</div>
      <div v-else-if="!error && items.length === 0" class="loading">{{ t('auditLog.empty') }}</div>
      <div v-else-if="items.length > 0" class="table-container" :class="{ 'is-refreshing': loading }">
        <table class="audit-table">
          <thead>
            <tr>
              <th>{{ t('auditLog.columns.time') }}</th>
              <th>{{ t('auditLog.columns.actor') }}</th>
              <th>{{ t('auditLog.columns.action') }}</th>
              <th>{{ t('auditLog.columns.entity') }}</th>
              <th>{{ t('auditLog.columns.summary') }}</th>
              <th class="col-chevron"><span class="sr-only">{{ t('auditLog.columns.details') }}</span></th>
            </tr>
          </thead>
          <tbody>
            <template v-for="item in items" :key="item.id">
              <tr class="entry-row" @click="toggleRow(item.id)">
                <td class="nowrap">{{ formatTime(item.timestamp) }}</td>
                <td>{{ item.actor }}</td>
                <td>
                  <span class="badge" :class="actionClass[item.action]">{{ labelFor('actions', item.action) }}</span>
                </td>
                <td>
                  <div class="entity">
                    <span>{{ labelFor('entities', item.entity_type) }}</span>
                    <code class="entity-id">{{ item.entity_id }}</code>
                  </div>
                </td>
                <td class="summary">{{ item.summary }}</td>
                <td class="col-chevron">
                  <button
                    type="button"
                    class="chevron-btn"
                    :aria-expanded="String(expanded.has(item.id))"
                    :aria-controls="`audit-detail-${item.id}`"
                    :aria-label="t('auditLog.columns.details')"
                    @click.stop="toggleRow(item.id)"
                  >
                    <svg
                      class="chevron"
                      :class="{ open: expanded.has(item.id) }"
                      viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                      stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                </td>
              </tr>
              <tr v-if="expanded.has(item.id)" :id="`audit-detail-${item.id}`" class="detail-row">
                <td colspan="6">
                  <p v-if="!item.changes || item.changes.length === 0" class="no-changes">
                    {{ t('auditLog.noChanges') }}
                  </p>
                  <table v-else class="diff-table">
                    <thead>
                      <tr>
                        <th>{{ t('auditLog.diff.field') }}</th>
                        <th>{{ t('auditLog.diff.before') }}</th>
                        <th>{{ t('auditLog.diff.after') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="change in item.changes" :key="change.field">
                        <td class="diff-field">{{ change.field }}</td>
                        <td :class="{ 'diff-before': !isNil(change.before) }">
                          <span v-if="isNil(change.before)" class="placeholder">-</span>
                          <pre v-else-if="isComplex(change.before)">{{ formatValue(change.before) }}</pre>
                          <span v-else>{{ formatValue(change.before) }}</span>
                        </td>
                        <td :class="{ 'diff-after': !isNil(change.after) }">
                          <span v-if="isNil(change.after)" class="placeholder">-</span>
                          <pre v-else-if="isComplex(change.after)">{{ formatValue(change.after) }}</pre>
                          <span v-else>{{ formatValue(change.after) }}</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <div v-if="items.length > 0" class="pagination">
        <span class="range">
          {{ t('auditLog.pagination.showing', { from: rangeFrom, to: rangeTo, total }) }}
        </span>
        <div class="pager-controls">
          <label class="per-page">
            <span>{{ t('auditLog.pagination.perPage') }}</span>
            <select v-model.number="pageSize">
              <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
            </select>
          </label>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="page <= 1 || loading" @click="page--">
            {{ t('auditLog.pagination.previous') }}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="page >= totalPages || loading" @click="page++">
            {{ t('auditLog.pagination.next') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.field-label {
  font-size: var(--text-xs);
  font-weight: 500;
  color: var(--color-text-muted);
}

.table-card {
  padding: 0;
  overflow: hidden;
}

.table-container.is-refreshing {
  opacity: 0.6;
  transition: opacity 150ms ease;
}

.nowrap {
  white-space: nowrap;
}

.entity {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.entity-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

.summary {
  min-width: 240px;
}

.entry-row {
  cursor: pointer;
}

.col-chevron {
  width: 48px;
  text-align: center;
}

.chevron-btn {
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
}

.chevron-btn:hover {
  background: var(--color-surface-muted);
  color: var(--color-text);
}

.chevron {
  transition: transform 150ms ease;
}

.chevron.open {
  transform: rotate(180deg);
}

.detail-row,
.detail-row:hover {
  background: var(--color-bg);
}

.detail-row td {
  height: auto;
  padding: var(--space-4) var(--space-6);
}

.no-changes {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.diff-table {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.diff-table td {
  height: auto;
  vertical-align: top;
  font-size: var(--text-sm);
}

.diff-table tbody tr:last-child td {
  border-bottom: none;
}

.diff-table tbody tr:hover {
  background: transparent;
}

.diff-field {
  font-weight: 500;
  white-space: nowrap;
}

.diff-before {
  background: var(--accent-tint-danger);
}

.diff-after {
  background: var(--accent-tint-success);
}

.diff-table pre {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: var(--text-xs);
  white-space: pre-wrap;
  word-break: break-word;
}

.placeholder {
  color: var(--color-text-subtle);
}

.pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border-top: 1px solid var(--color-border);
}

.range {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.pager-controls {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.per-page {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.per-page select {
  height: 32px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}
</style>
