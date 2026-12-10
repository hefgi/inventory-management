import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

// Views fetch on mount: serve a tiny fixed dataset instead of the network
vi.mock('../src/api', () => ({
  api: {
    getInventory: vi.fn(async () => [
      {
        id: 1,
        sku: 'PCB-001',
        name: 'Main Control Board',
        category: 'Circuit Boards',
        warehouse: 'Tokyo',
        location: 'A-1',
        quantity_on_hand: 50,
        reorder_point: 20,
        unit_cost: 10,
        supplier_name: 'Acme'
      }
    ]),
    getSpendingSummary: vi.fn(async () => ({})),
    getMonthlySpending: vi.fn(async () => [
      { month: 'Jan', procurement: 1000, operational: 200, labor: 300, overhead: 400 }
    ]),
    getCategorySpending: vi.fn(async () => []),
    getTransactions: vi.fn(async () => [
      { id: 7, description: 'Sensor restock', vendor: 'Acme', date: '2025-01-15', amount: 1200 }
    ]),
    getOrders: vi.fn(async () => [])
  }
}))

import Inventory from '../src/views/Inventory.vue'
import Spending from '../src/views/Spending.vue'

const mountView = async (view, modal) => {
  const wrapper = mount(view, { global: { stubs: { [modal]: true } } })
  await flushPromises()
  return wrapper
}

describe('keyboard access to clickable rows and bars', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('makes inventory rows focusable buttons with a name', async () => {
    const wrapper = await mountView(Inventory, 'InventoryDetailModal')
    const row = wrapper.find('tbody tr.clickable-row')
    expect(row.attributes('tabindex')).toBe('0')
    expect(row.attributes('role')).toBe('button')
    expect(row.attributes('aria-label')).toContain('PCB-001')
  })

  it.each(['Enter', ' '])('opens the inventory detail on %j', async (key) => {
    const wrapper = await mountView(Inventory, 'InventoryDetailModal')
    const modal = wrapper.findComponent({ name: 'InventoryDetailModal' })
    expect(modal.props('isOpen')).toBe(false)

    await wrapper.find('tbody tr.clickable-row').trigger('keydown', { key })
    expect(modal.props('isOpen')).toBe(true)
    expect(modal.props('inventoryItem').sku).toBe('PCB-001')
  })

  it('renders spending bars as buttons that open the cost detail', async () => {
    const wrapper = await mountView(Spending, 'CostDetailModal')
    const bar = wrapper.find('.stacked-bar')
    expect(bar.element.tagName).toBe('BUTTON')
    expect(bar.attributes('type')).toBe('button')
    expect(bar.attributes('aria-label')).toContain('1,900')

    // A native button turns Enter/Space into a click, so the click path is the keyboard path
    await bar.trigger('click')
    const modal = wrapper.findComponent({ name: 'CostDetailModal' })
    expect(modal.props('isOpen')).toBe(true)
    expect(modal.props('costData').month).toBe('Jan')
  })

  it('opens a transaction from the keyboard', async () => {
    const wrapper = await mountView(Spending, 'CostDetailModal')
    const row = wrapper.find('.transactions-table tbody tr')
    expect(row.attributes('tabindex')).toBe('0')
    expect(row.attributes('aria-label')).toContain('Sensor restock')

    // Transactions show their details in a native alert
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await row.trigger('keydown', { key: 'Enter' })
    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('Sensor restock'))
    vi.restoreAllMocks()
  })
})
