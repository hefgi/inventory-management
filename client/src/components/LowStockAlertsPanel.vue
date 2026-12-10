<template>
  <Teleport to="body">
    <Transition name="panel">
      <div v-if="isOpen" class="alerts-overlay" @click="close">
        <aside
          ref="panelRef"
          class="alerts-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="alerts-panel-title"
          tabindex="-1"
          @click.stop
          @keydown.esc.stop="close"
        >
          <header class="panel-header">
            <div class="panel-heading">
              <h3 id="alerts-panel-title" class="panel-title">{{ t('alerts.title') }}</h3>
              <p v-if="!loading && !error && visibleCount > 0" class="panel-summary">
                {{ visibleCount === 1 ? t('alerts.summaryOne') : t('alerts.summary', { count: visibleCount }) }}
                <span v-if="visibleCritical > 0" class="summary-critical">
                  &middot; {{ t('alerts.summaryCritical', { count: visibleCritical }) }}
                </span>
              </p>
            </div>
            <button type="button" class="close-button" :aria-label="t('common.close')" @click="close">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M15 5L5 15M5 5L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </button>
          </header>

          <div class="panel-body">
            <div v-if="loading && alerts.length === 0" class="loading">{{ t('common.loading') }}</div>
            <div v-else-if="error" class="error">
              <p>{{ t('alerts.loadError') }}</p>
              <button type="button" class="btn btn-secondary btn-sm retry" @click="load">{{ t('alerts.retry') }}</button>
            </div>
            <div v-else-if="visibleAlerts.length === 0" class="empty-state">
              <p class="empty-title">{{ alerts.length === 0 ? t('alerts.empty') : t('alerts.allDismissed') }}</p>
              <p v-if="alerts.length === 0" class="empty-hint">{{ t('alerts.emptyHint') }}</p>
            </div>
            <ul v-else class="alert-list">
              <li v-for="alert in visibleAlerts" :key="alert.sku + alert.warehouse" class="alert-item">
                <div class="alert-top">
                  <div class="alert-id">
                    <strong class="alert-sku">{{ alert.sku }}</strong>
                    <span :class="['badge', alert.severity === 'critical' ? 'danger' : 'warning']">
                      {{ t(`alerts.severity.${alert.severity}`) }}
                    </span>
                  </div>
                  <button
                    type="button"
                    class="close-button dismiss"
                    :aria-label="t('alerts.dismiss', { sku: alert.sku })"
                    @click="dismiss(alert)"
                  >
                    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path d="M15 5L5 15M5 5L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                  </button>
                </div>

                <div class="alert-name">{{ translateProductName(alert.name) }}</div>
                <div class="alert-meta">{{ translateWarehouse(alert.warehouse) }}</div>

                <div class="meter-row">
                  <div
                    class="meter"
                    role="meter"
                    :aria-label="t('alerts.onHand')"
                    :aria-valuenow="alert.quantity_on_hand"
                    aria-valuemin="0"
                    :aria-valuemax="Math.max(alert.reorder_point, alert.quantity_on_hand)"
                  >
                    <div :class="['meter-fill', alert.severity]" :style="{ width: meterWidth(alert) }"></div>
                  </div>
                  <span class="meter-text">{{ alert.quantity_on_hand }} / {{ alert.reorder_point }}</span>
                </div>

                <div class="alert-bottom">
                  <div class="chips">
                    <span v-for="reason in alert.reasons" :key="reason" class="chip">
                      {{ reasonLabel(alert, reason) }}
                    </span>
                  </div>
                  <router-link
                    class="btn btn-primary btn-sm"
                    :to="{ path: '/restocking', query: { sku: alert.sku, warehouse: alert.warehouse } }"
                    @click="close"
                  >
                    {{ t('alerts.restock') }}
                  </router-link>
                </div>
              </li>
            </ul>
          </div>

          <footer v-if="dismissedCount > 0" class="panel-footer">
            <button type="button" class="btn btn-ghost btn-sm" @click="restoreAll">
              {{ t('alerts.showDismissed', { count: dismissedCount }) }}
            </button>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { ref, watch, nextTick, onUnmounted } from 'vue'
import { useI18n } from '../composables/useI18n'
import { useLowStockAlerts } from '../composables/useLowStockAlerts'

export default {
  name: 'LowStockAlertsPanel',
  props: {
    isOpen: { type: Boolean, default: false }
  },
  emits: ['close'],
  setup(props, { emit }) {
    const { t, translateProductName, translateWarehouse } = useI18n()
    const {
      alerts, loading, error, visibleAlerts, visibleCount, visibleCritical,
      dismissedCount, load, dismiss, restoreAll
    } = useLowStockAlerts()

    const panelRef = ref(null)
    let previouslyFocused = null

    const close = () => emit('close')

    // Fill = share of the reorder point still on hand, clamped to 0-100%
    const meterWidth = (alert) => {
      if (!alert.reorder_point) return '0%'
      const pct = Math.min(100, Math.max(0, (alert.quantity_on_hand / alert.reorder_point) * 100))
      return `${pct}%`
    }

    const reasonLabel = (alert, reason) => {
      if (reason === 'projected_stockout') {
        // days_until_stockout can be null when the backend has no projection
        return alert.days_until_stockout == null
          ? t('alerts.reason.projected_stockout_unknown')
          : t('alerts.reason.projected_stockout', { days: Math.round(alert.days_until_stockout) })
      }
      return t(`alerts.reason.${reason}`)
    }

    // Move focus into the dialog on open, and return it to the trigger on close
    watch(() => props.isOpen, async (open) => {
      if (open) {
        previouslyFocused = document.activeElement
        await nextTick()
        panelRef.value?.focus()
      } else if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus()
        previouslyFocused = null
      }
    })

    // Escape also closes when focus is outside the panel (e.g. on the backdrop)
    const onDocKeydown = (e) => {
      if (e.key === 'Escape' && props.isOpen) close()
    }
    document.addEventListener('keydown', onDocKeydown)
    onUnmounted(() => document.removeEventListener('keydown', onDocKeydown))

    return {
      t, translateProductName, translateWarehouse,
      alerts, loading, error, visibleAlerts, visibleCount, visibleCritical,
      dismissedCount, load, dismiss, restoreAll,
      panelRef, close, meterWidth, reasonLabel
    }
  }
}
</script>

<style scoped>
.alerts-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  justify-content: flex-end;
  background: rgba(15, 23, 42, 0.4);
}

.alerts-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 420px;
  height: 100%;
  background: var(--color-surface);
  box-shadow: var(--shadow-md);
  outline: none;
}

.panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-5) var(--space-6);
  border-bottom: 1px solid var(--color-border);
}

.panel-title {
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
}

.panel-summary {
  margin-top: var(--space-1);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.summary-critical {
  color: #991b1b;
  font-weight: 500;
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-4) var(--space-6);
}

.alert-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.alert-item {
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
}

.alert-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.alert-id {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.alert-sku {
  font-size: var(--text-base);
  color: var(--color-text);
}

.dismiss {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
}

.alert-name {
  margin-top: var(--space-1);
  font-size: var(--text-base);
  color: var(--color-text);
}

.alert-meta {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.meter-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

.meter {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: var(--color-surface-muted);
  overflow: hidden;
}

.meter-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--color-warning);
}

.meter-fill.critical {
  background: var(--color-danger);
}

.meter-text {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}

.alert-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-3);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
}

.chip {
  padding: 2px var(--space-2);
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  line-height: 1.5;
}

.alert-bottom .btn {
  text-decoration: none;
  flex-shrink: 0;
}

.retry {
  margin-top: var(--space-2);
}

.empty-state {
  text-align: center;
  padding: var(--space-10) var(--space-4);
}

.empty-title {
  font-weight: 600;
  color: var(--color-text);
}

.empty-hint {
  margin-top: var(--space-1);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.panel-footer {
  padding: var(--space-3) var(--space-6);
  border-top: 1px solid var(--color-border);
}

.panel-enter-active,
.panel-leave-active {
  transition: background-color 200ms ease;
}

.panel-enter-active .alerts-panel,
.panel-leave-active .alerts-panel {
  transition: transform 200ms ease;
}

.panel-enter-from,
.panel-leave-to {
  background: rgba(15, 23, 42, 0);
}

.panel-enter-from .alerts-panel,
.panel-leave-to .alerts-panel {
  transform: translateX(100%);
}

@media (prefers-reduced-motion: reduce) {
  .panel-enter-active,
  .panel-leave-active,
  .panel-enter-active .alerts-panel,
  .panel-leave-active .alerts-panel {
    transition: none;
  }
}

@media (max-width: 767px) {
  .alerts-panel {
    max-width: none;
  }
}
</style>
