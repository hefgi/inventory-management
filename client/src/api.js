import axios from 'axios'
import { useAuth } from './composables/useAuth'

// Overridable so parallel previews can point at their own backend
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8001/api'

// Identify the acting user on every request. currentUser is a computed, so it is
// read per request and follows the language switch. Header values must be ASCII,
// so the name (e.g. 田中 太郎) is URL-encoded; the backend unquotes it.
const { currentUser } = useAuth()
axios.interceptors.request.use((config) => {
  config.headers = config.headers || {}
  config.headers['X-Actor'] = encodeURIComponent(currentUser.value.name)
  return config
})

// Shared query string builder for endpoints that accept the global filters
const buildFilterParams = (filters = {}) => {
  const params = new URLSearchParams()
  for (const key of ['warehouse', 'category', 'status', 'month']) {
    if (filters[key] && filters[key] !== 'all') params.append(key, filters[key])
  }
  return params.toString()
}

export const api = {
  async getInventory(filters = {}) {
    const params = new URLSearchParams()
    if (filters.warehouse && filters.warehouse !== 'all') params.append('warehouse', filters.warehouse)
    if (filters.category && filters.category !== 'all') params.append('category', filters.category)

    const response = await axios.get(`${API_BASE_URL}/inventory?${params.toString()}`)
    return response.data
  },

  async getLowStockAlerts(filters = {}) {
    const params = new URLSearchParams()
    if (filters.warehouse && filters.warehouse !== 'all') params.append('warehouse', filters.warehouse)
    if (filters.category && filters.category !== 'all') params.append('category', filters.category)
    if (filters.horizon_days) params.append('horizon_days', filters.horizon_days)

    const response = await axios.get(`${API_BASE_URL}/alerts/low-stock?${params.toString()}`)
    return response.data
  },

  async getInventoryItem(id) {
    const response = await axios.get(`${API_BASE_URL}/inventory/${id}`)
    return response.data
  },

  async getOrders(filters = {}) {
    const params = new URLSearchParams()
    if (filters.warehouse && filters.warehouse !== 'all') params.append('warehouse', filters.warehouse)
    if (filters.category && filters.category !== 'all') params.append('category', filters.category)
    if (filters.status && filters.status !== 'all') params.append('status', filters.status)
    if (filters.month && filters.month !== 'all') params.append('month', filters.month)

    const response = await axios.get(`${API_BASE_URL}/orders?${params.toString()}`)
    return response.data
  },

  async getOrder(id) {
    const response = await axios.get(`${API_BASE_URL}/orders/${id}`)
    return response.data
  },

  async getDemandForecasts() {
    const response = await axios.get(`${API_BASE_URL}/demand`)
    return response.data
  },

  async getRestockOrders() {
    const response = await axios.get(`${API_BASE_URL}/restock-orders`)
    return response.data
  },

  async createRestockOrder(data) {
    const response = await axios.post(`${API_BASE_URL}/restock-orders`, data)
    return response.data
  },

  async getBacklog() {
    const response = await axios.get(`${API_BASE_URL}/backlog`)
    return response.data
  },

  async getDashboardSummary(filters = {}) {
    const params = new URLSearchParams()
    if (filters.warehouse && filters.warehouse !== 'all') params.append('warehouse', filters.warehouse)
    if (filters.category && filters.category !== 'all') params.append('category', filters.category)
    if (filters.status && filters.status !== 'all') params.append('status', filters.status)
    if (filters.month && filters.month !== 'all') params.append('month', filters.month)

    const response = await axios.get(`${API_BASE_URL}/dashboard/summary?${params.toString()}`)
    return response.data
  },

  async getSpendingSummary() {
    const response = await axios.get(`${API_BASE_URL}/spending/summary`)
    return response.data
  },

  async getMonthlySpending() {
    const response = await axios.get(`${API_BASE_URL}/spending/monthly`)
    return response.data
  },

  async getCategorySpending() {
    const response = await axios.get(`${API_BASE_URL}/spending/categories`)
    return response.data
  },

  async getTransactions() {
    const response = await axios.get(`${API_BASE_URL}/spending/transactions`)
    return response.data
  },

  async getQuarterlyReports(filters = {}) {
    const response = await axios.get(`${API_BASE_URL}/reports/quarterly?${buildFilterParams(filters)}`)
    return response.data
  },

  async getMonthlyTrends(filters = {}) {
    const response = await axios.get(`${API_BASE_URL}/reports/monthly-trends?${buildFilterParams(filters)}`)
    return response.data
  },

  // Warehouse is the only filter that applies (categories have no time dimension)
  async getCategories(filters = {}) {
    const params = new URLSearchParams()
    if (filters.warehouse && filters.warehouse !== 'all') params.append('warehouse', filters.warehouse)
    const response = await axios.get(`${API_BASE_URL}/categories?${params.toString()}`)
    return response.data
  },

  async getCategory(id, filters = {}) {
    const params = new URLSearchParams()
    if (filters.warehouse && filters.warehouse !== 'all') params.append('warehouse', filters.warehouse)
    const response = await axios.get(`${API_BASE_URL}/categories/${encodeURIComponent(id)}?${params.toString()}`)
    return response.data
  },

  async getAuditLog(params = {}) {
    const query = {}
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '' && value !== 'all') query[key] = value
    }
    const response = await axios.get(`${API_BASE_URL}/audit-log`, { params: query })
    return response.data
  },

  async getTasks() {
    const response = await axios.get(`${API_BASE_URL}/tasks`)
    return response.data
  },

  async createTask(taskData) {
    const response = await axios.post(`${API_BASE_URL}/tasks`, taskData)
    return response.data
  },

  async deleteTask(taskId) {
    const response = await axios.delete(`${API_BASE_URL}/tasks/${taskId}`)
    return response.data
  },

  async toggleTask(taskId) {
    const response = await axios.patch(`${API_BASE_URL}/tasks/${taskId}`)
    return response.data
  },

  async createPurchaseOrder(purchaseOrderData) {
    const response = await axios.post(`${API_BASE_URL}/purchase-orders`, purchaseOrderData)
    return response.data
  },

  async getPurchaseOrderByBacklogItem(backlogItemId) {
    const response = await axios.get(`${API_BASE_URL}/purchase-orders/${backlogItemId}`)
    return response.data
  },

  async getSuppliers() {
    const response = await axios.get(`${API_BASE_URL}/suppliers`)
    return response.data
  },

  async getSupplier(id) {
    const response = await axios.get(`${API_BASE_URL}/suppliers/${encodeURIComponent(id)}`)
    return response.data
  },

  async getWarehouseStock(warehouse, category = 'all') {
    const params = new URLSearchParams({ warehouse: warehouse })
    if (category !== 'all') {
      params.append('category', category)
    }
    const response = await axios.get(`${API_BASE_URL}/inventory?${params.toString()}`)
    return response.data
  }
}
