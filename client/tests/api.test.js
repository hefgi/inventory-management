import { beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { api } from '../src/api'

// api.js registers a request interceptor (X-Actor header) at import time, so the
// mock needs interceptors.request.use as well as the HTTP verbs.
vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: { request: { use: vi.fn() } }
  }
}))

// Query string of the last GET, independent of the configured base URL
function lastQuery() {
  const url = axios.get.mock.calls.at(-1)[0]
  return new URL(url, 'http://test').searchParams
}

describe('api query params', () => {
  beforeEach(() => {
    axios.get.mockReset().mockResolvedValue({ data: [] })
  })

  it('sends no params when every filter is all', async () => {
    await api.getOrders({ warehouse: 'all', category: 'all', status: 'all', month: 'all' })
    expect([...lastQuery().keys()]).toEqual([])
  })

  it('sends only the active order filters', async () => {
    await api.getOrders({ warehouse: 'San Francisco', category: 'all', status: 'shipped', month: 'Q1-2025' })
    const q = lastQuery()
    expect(q.get('warehouse')).toBe('San Francisco')
    expect(q.get('status')).toBe('shipped')
    expect(q.get('month')).toBe('Q1-2025')
    expect(q.has('category')).toBe(false)
  })

  it('never sends status or month for inventory, which has no such filters', async () => {
    await api.getInventory({ warehouse: 'Tokyo', category: 'sensors', status: 'shipped', month: '2025-01' })
    const q = lastQuery()
    expect(q.get('warehouse')).toBe('Tokyo')
    expect(q.get('category')).toBe('sensors')
    expect(q.has('status')).toBe(false)
    expect(q.has('month')).toBe(false)
  })

  it('returns the response data', async () => {
    axios.get.mockResolvedValue({ data: [{ id: '1' }] })
    await expect(api.getOrders()).resolves.toEqual([{ id: '1' }])
  })

  it('sends horizon_days for low-stock alerts but drops all filters', async () => {
    axios.get.mockResolvedValue({ data: { alerts: [] } })
    await api.getLowStockAlerts({ warehouse: 'all', category: 'sensors', horizon_days: 30 })
    const q = lastQuery()
    expect(q.has('warehouse')).toBe(false)
    expect(q.get('category')).toBe('sensors')
    expect(q.get('horizon_days')).toBe('30')
  })
})

describe('supplier api', () => {
  beforeEach(() => {
    axios.get.mockReset().mockResolvedValue({ data: [] })
  })

  it('lists suppliers', async () => {
    await api.getSuppliers()
    expect(new URL(axios.get.mock.calls.at(-1)[0], 'http://test').pathname).toMatch(/\/suppliers$/)
  })

  it('encodes the supplier id in the detail url', async () => {
    axios.get.mockResolvedValue({ data: { id: 'SUP-002' } })
    await expect(api.getSupplier('SUP/002')).resolves.toEqual({ id: 'SUP-002' })
    expect(axios.get.mock.calls.at(-1)[0]).toMatch(/\/suppliers\/SUP%2F002$/)
  })
})
