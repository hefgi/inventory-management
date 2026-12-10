import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import FilterBar from '../src/components/FilterBar.vue'
import { useFilters } from '../src/composables/useFilters'

describe('FilterBar', () => {
  beforeEach(() => {
    useFilters().resetFilters()
  })

  it('renders the four filter selects', () => {
    const wrapper = mount(FilterBar)
    expect(wrapper.findAll('select')).toHaveLength(4)
    expect(wrapper.text()).toContain('Time Period')
  })

  it('disables reset until a filter is active', async () => {
    const wrapper = mount(FilterBar)
    const reset = wrapper.find('.reset-filters-btn')
    expect(reset.attributes('disabled')).toBeDefined()

    await wrapper.findAll('select')[1].setValue('Tokyo')
    expect(reset.attributes('disabled')).toBeUndefined()
  })

  it('writes selections into the shared filter state', async () => {
    const wrapper = mount(FilterBar)
    const [period, location, category, status] = wrapper.findAll('select')
    await period.setValue('2025-02')
    await location.setValue('London')
    await category.setValue('sensors')
    await status.setValue('delivered')

    expect(useFilters().getCurrentFilters()).toEqual({
      warehouse: 'London',
      category: 'sensors',
      status: 'delivered',
      month: '2025-02'
    })
  })

  it('reset button clears the state and the selects', async () => {
    const wrapper = mount(FilterBar)
    await wrapper.findAll('select')[3].setValue('shipped')
    await wrapper.find('.reset-filters-btn').trigger('click')

    expect(useFilters().hasActiveFilters.value).toBe(false)
    expect(wrapper.findAll('select')[3].element.value).toBe('all')
  })
})
