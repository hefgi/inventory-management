import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

const getLowStockAlerts = vi.fn()
vi.mock('../src/api', () => ({ api: { getLowStockAlerts: (...args) => getLowStockAlerts(...args) } }))

const ALERTS = [
  { sku: 'A-1', warehouse: 'Tokyo', quantity_on_hand: 5, severity: 'critical' },
  { sku: 'B-2', warehouse: 'London', quantity_on_hand: 40, severity: 'warning' }
]

// The composable keeps module-level state, so load a fresh copy per test
async function fresh() {
  vi.resetModules()
  const { useLowStockAlerts } = await import('../src/composables/useLowStockAlerts')
  const { useFilters } = await import('../src/composables/useFilters')
  return { alerts: useLowStockAlerts(), filters: useFilters() }
}

describe('useLowStockAlerts', () => {
  beforeEach(() => {
    localStorage.clear()
    getLowStockAlerts.mockReset().mockResolvedValue({ alerts: ALERTS })
  })

  it('loads alerts using the warehouse and category filters', async () => {
    const { alerts, filters } = await fresh()
    filters.selectedLocation.value = 'Tokyo'
    await alerts.load()

    expect(getLowStockAlerts).toHaveBeenLastCalledWith({ warehouse: 'Tokyo', category: 'all' })
    expect(alerts.visibleCount.value).toBe(2)
    expect(alerts.visibleCritical.value).toBe(1)
  })

  it('reloads when the filter bar changes', async () => {
    const { filters } = await fresh()
    filters.selectedCategory.value = 'sensors'
    await nextTick()
    expect(getLowStockAlerts).toHaveBeenLastCalledWith({ warehouse: 'all', category: 'sensors' })
  })

  it('dismisses an alert and persists it', async () => {
    const { alerts } = await fresh()
    await alerts.load()
    alerts.dismiss(ALERTS[0])

    expect(alerts.visibleCount.value).toBe(1)
    expect(alerts.dismissedCount.value).toBe(1)
    expect(JSON.parse(localStorage.getItem('low-stock-dismissed'))).toEqual(['A-1|Tokyo|5'])
  })

  it('brings a dismissed alert back when its stock changes', async () => {
    const { alerts } = await fresh()
    await alerts.load()
    alerts.dismiss(ALERTS[0])

    getLowStockAlerts.mockResolvedValue({ alerts: [{ ...ALERTS[0], quantity_on_hand: 2 }, ALERTS[1]] })
    await alerts.load()
    expect(alerts.visibleCount.value).toBe(2)
  })

  it('restoreAll only clears dismissals for loaded alerts', async () => {
    localStorage.setItem('low-stock-dismissed', JSON.stringify(['Z-9|Paris|1']))
    const { alerts } = await fresh()
    await alerts.load()
    alerts.dismiss(ALERTS[1])
    alerts.restoreAll()

    expect(alerts.visibleCount.value).toBe(2)
    expect(JSON.parse(localStorage.getItem('low-stock-dismissed'))).toEqual(['Z-9|Paris|1'])
  })

  it('survives corrupt stored dismissals', async () => {
    localStorage.setItem('low-stock-dismissed', '{not json')
    const { alerts } = await fresh()
    await alerts.load()
    expect(alerts.visibleCount.value).toBe(2)
  })

  it('ignores a stale response that resolves after a newer one', async () => {
    const { alerts } = await fresh()
    let resolveSlow
    getLowStockAlerts.mockReturnValueOnce(new Promise((r) => (resolveSlow = r)))
    const slow = alerts.load()
    getLowStockAlerts.mockResolvedValueOnce({ alerts: [ALERTS[1]] })
    await alerts.load()

    resolveSlow({ alerts: ALERTS })
    await slow
    expect(alerts.alerts.value).toEqual([ALERTS[1]])
    expect(alerts.loading.value).toBe(false)
  })

  it('exposes the error message when loading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    getLowStockAlerts.mockRejectedValue(new Error('boom'))
    const { alerts } = await fresh()
    await alerts.load()
    expect(alerts.error.value).toBe('boom')
    expect(alerts.loading.value).toBe(false)
  })
})
