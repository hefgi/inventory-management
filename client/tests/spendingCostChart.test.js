import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { useI18n } from '../src/composables/useI18n'

// Two months shaped like the real data: totals of $1.405M and $1.61M
vi.mock('../src/api', () => ({
  api: {
    getSpendingSummary: vi.fn(async () => ({})),
    getMonthlySpending: vi.fn(async () => [
      { month: 'Jan', procurement: 555000, operational: 285000, labor: 420000, overhead: 145000 },
      { month: 'Mar', procurement: 620000, operational: 340000, labor: 485000, overhead: 165000 }
    ]),
    getCategorySpending: vi.fn(async () => []),
    getTransactions: vi.fn(async () => []),
    getOrders: vi.fn(async () => [])
  }
}))

import Spending from '../src/views/Spending.vue'

const costChart = async () => {
  const wrapper = mount(Spending, { global: { stubs: { CostDetailModal: true, TransactionDetailModal: true } } })
  await flushPromises()
  // The cost chart is the one whose bars are buttons
  const card = wrapper.findAll('.chart-card').find(c => c.find('.stacked-bar').exists())
  const ticks = card.findAll('.y-axis span').map(s => s.text())
  const barHeights = card.findAll('.stacked-bar').map(bar =>
    bar.findAll('.bar-segment').reduce((sum, seg) => sum + parseFloat(seg.element.style.height), 0)
  )
  return { wrapper, ticks, barHeights }
}

describe('Finance cost chart axis', () => {
  afterEach(() => useI18n().setLocale('en'))

  it('scales to the monthly totals so every bar fits', async () => {
    const { ticks, barHeights } = await costChart()
    expect(ticks).toEqual(['$2M', '$1.5M', '$1M', '$500K', '$0'])
    // 1.405M / 2M and 1.61M / 2M of the plot height
    expect(barHeights[0]).toBeCloseTo(70.25)
    expect(barHeights[1]).toBeCloseTo(80.5)
    barHeights.forEach(h => expect(h).toBeLessThanOrEqual(100))
  })

  it('uses round yen ticks and converted amounts in Japanese', async () => {
    useI18n().setLocale('ja')
    const { wrapper, ticks, barHeights } = await costChart()
    expect(ticks).toEqual(['¥300M', '¥225M', '¥150M', '¥75M', '¥0'])
    expect(barHeights[1]).toBeCloseTo(80.5)
    // Accessible name shows the converted total (1.61M x 150), not dollars with a yen sign
    expect(wrapper.findAll('.stacked-bar')[1].attributes('aria-label')).toContain('¥241,500,000')
  })
})
