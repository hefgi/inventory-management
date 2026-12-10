import { ref } from 'vue'
import { api } from '../api'
import { useI18n } from './useI18n'

// Module-level cache: the unfiltered category list is fetched once and shared
// (inventory modal, categories view). Warehouse-scoped totals are NOT cached here.
const categories = ref([])
let loadPromise = null

const loadCategories = () => {
  if (!loadPromise) {
    loadPromise = api.getCategories()
      .then((list) => {
        categories.value = list
        return list
      })
      .catch((err) => {
        // Allow a retry on the next call instead of caching the failure
        loadPromise = null
        throw err
      })
  }
  return loadPromise
}

export function useCategories() {
  const { t } = useI18n()

  const getCategoryById = (id) => categories.value.find((c) => c.id === id) || null

  // t() returns the key itself when no translation exists, so compare to detect a miss
  const translated = (id, field, fallback) => {
    if (!id) return fallback
    const key = `categoryData.${id}.${field}`
    const value = t(key)
    return value === key ? fallback : value
  }

  const categoryName = (cat) => (cat ? translated(cat.id, 'name', cat.name) : '')
  const categoryDescription = (cat) => (cat ? translated(cat.id, 'description', cat.description) : '')

  const policyLabel = (policy) => {
    const key = `categoriesPage.policies.${policy}`
    const value = t(key)
    return value === key ? policy : value
  }

  return {
    categories,
    loadCategories,
    getCategoryById,
    categoryName,
    categoryDescription,
    policyLabel
  }
}
