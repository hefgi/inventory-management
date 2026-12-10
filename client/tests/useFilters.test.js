import { beforeEach, describe, expect, it } from 'vitest'
import { useFilters } from '../src/composables/useFilters'

describe('useFilters', () => {
  beforeEach(() => {
    // State is a module-level singleton, so reset it between tests
    useFilters().resetFilters()
  })

  it('starts with every filter set to all and nothing active', () => {
    const f = useFilters()
    expect(f.hasActiveFilters.value).toBe(false)
    expect(f.getCurrentFilters()).toEqual({ warehouse: 'all', category: 'all', status: 'all' })
  })

  it('shares state between callers', () => {
    useFilters().selectedLocation.value = 'Tokyo'
    expect(useFilters().selectedLocation.value).toBe('Tokyo')
  })

  it.each(['selectedPeriod', 'selectedLocation', 'selectedCategory', 'selectedStatus'])(
    'marks filters active when %s changes',
    (key) => {
      const f = useFilters()
      f[key].value = 'something'
      expect(f.hasActiveFilters.value).toBe(true)
    }
  )

  it('maps the period to month only when one is chosen', () => {
    const f = useFilters()
    expect(f.getCurrentFilters()).not.toHaveProperty('month')

    f.selectedPeriod.value = '2025-03'
    expect(f.getCurrentFilters().month).toBe('2025-03')
  })

  it('returns all current values for API calls', () => {
    const f = useFilters()
    f.selectedLocation.value = 'London'
    f.selectedCategory.value = 'sensors'
    f.selectedStatus.value = 'shipped'
    expect(f.getCurrentFilters()).toEqual({ warehouse: 'London', category: 'sensors', status: 'shipped' })
  })

  it('resetFilters clears everything', () => {
    const f = useFilters()
    f.selectedPeriod.value = '2025-01'
    f.selectedStatus.value = 'delivered'
    f.resetFilters()
    expect(f.hasActiveFilters.value).toBe(false)
    expect(f.selectedPeriod.value).toBe('all')
  })
})
