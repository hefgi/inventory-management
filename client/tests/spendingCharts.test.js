import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { useI18n } from '../src/composables/useI18n'

// Mutable fixture so a test can swap in empty data. Shaped like the real data:
// monthly cost totals of $1.405M and $1.61M, one February order worth $1.8M.
const data = vi.hoisted(() => ({ monthly: [], orders: [], categories: [] }))
const fullData = () => {
  data.monthly = [
    { month: 'Jan', procurement: 555000, operational: 285000, labor: 420000, overhead: 145000 },
    { month: 'Mar', procurement: 620000, operational: 340000, labor: 485000, overhead: 165000 }
  ]
  data.orders = [{ order_date: '2025-02-15T10:00:00', total_value: 1800000 }]
  data.categories = [{ category: 'Raw Materials', amount: 2562000, percentage: 42.5, change: 15.2 }]
}

vi.mock('../src/api', () => ({
  api: {
    getSpendingSummary: vi.fn(async () => ({})),
    getMonthlySpending: vi.fn(async () => data.monthly),
    getCategorySpending: vi.fn(async () => data.categories),
    getTransactions: vi.fn(async () => []),
    getOrders: vi.fn(async () => data.orders)
  }
}))

import Spending from '../src/views/Spending.vue'

const mountSpending = async () => {
  const wrapper = mount(Spending, { global: { stubs: { CostDetailModal: true, TransactionDetailModal: true } } })
  await flushPromises()
  const [revenueCard, costCard] = wrapper.findAll('.chart-card')
  const ticks = card => card.findAll('.y-axis span').map(s => s.text())
  const heights = (card, selector) => card.findAll(selector).map(el => parseFloat(el.element.style.height))
  return { wrapper, revenueCard, costCard, ticks, heights }
}

describe('Finance charts', () => {
  afterEach(() => useI18n().setLocale('en'))

  it('scales the cost chart to the monthly totals so every bar fits', async () => {
    fullData()
    const { costCard, ticks } = await mountSpending()
    expect(ticks(costCard)).toEqual(['$2M', '$1.5M', '$1M', '$500K', '$0'])
    const barHeights = costCard.findAll('.stacked-bar').map(bar =>
      bar.findAll('.bar-segment').reduce((sum, seg) => sum + parseFloat(seg.element.style.height), 0)
    )
    // 1.405M / 2M and 1.61M / 2M of the plot height
    expect(barHeights[0]).toBeCloseTo(70.25)
    expect(barHeights[1]).toBeCloseTo(80.5)
    expect(costCard.find('.bar-segment.procurement').attributes('title')).toBe('Procurement: $555,000')
  })

  it('uses round yen ticks and converted amounts in Japanese', async () => {
    fullData()
    useI18n().setLocale('ja')
    const { costCard, ticks } = await mountSpending()
    expect(ticks(costCard)).toEqual(['¥300M', '¥225M', '¥150M', '¥75M', '¥0'])
    // Accessible name shows the converted total (1.61M x 150), not dollars with a yen sign
    expect(costCard.findAll('.stacked-bar')[1].attributes('aria-label')).toContain('¥241,500,000')
    // Bar tooltips are translated too
    expect(costCard.find('.bar-segment.procurement').attributes('title')).toBe('調達: ¥83,250,000')
  })

  it('scales revenue vs costs to the larger of the two, in dollars and in yen', async () => {
    fullData()
    let { revenueCard, ticks, heights } = await mountSpending()
    expect(ticks(revenueCard)).toEqual(['$2M', '$1.5M', '$1M', '$500K', '$0'])
    // February revenue 1.8M of 2M
    expect(Math.max(...heights(revenueCard, '.revenue-bar'))).toBeCloseTo(90)

    useI18n().setLocale('ja')
    ;({ revenueCard, ticks } = await mountSpending())
    expect(ticks(revenueCard)).toEqual(['¥300M', '¥225M', '¥150M', '¥75M', '¥0'])
    expect(revenueCard.findAll('.revenue-bar')[1].attributes('title')).toContain('¥270,000,000')
  })

  it('converts category amounts to yen in Japanese', async () => {
    fullData()
    let { wrapper } = await mountSpending()
    expect(wrapper.find('.category-amount').text()).toBe('$2,562,000')

    useI18n().setLocale('ja')
    ;({ wrapper } = await mountSpending())
    expect(wrapper.find('.category-amount').text()).toBe('¥384,300,000')
  })

  it('shows no tick labels when there is nothing to plot', async () => {
    data.monthly = []
    data.orders = []
    data.categories = []
    const { revenueCard, costCard, ticks } = await mountSpending()
    expect(ticks(costCard)).toEqual([])
    expect(ticks(revenueCard)).toEqual([])
  })
})
