import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TransactionDetailModal from '../src/components/TransactionDetailModal.vue'
import { useI18n } from '../src/composables/useI18n'

const tx = {
  id: 'TXN-2025-0901',
  date: '2025-09-01',
  description: 'Steel Bearing Assembly Purchase',
  category: 'Components',
  amount: 13425,
  vendor: 'Industrial Supply Co',
  type: 'Purchase'
}

const { setLocale } = useI18n()
let wrapper

// BaseModal teleports to body, so query document.body rather than the wrapper
const mountModal = (props) => {
  wrapper = mount(TransactionDetailModal, {
    props: { isOpen: true, transaction: tx, ...props },
    attachTo: document.body,
    global: { stubs: { transition: false } }
  })
  return wrapper
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  setLocale('en')
})

describe('TransactionDetailModal', () => {
  it('formats the id like the Finance table (numeric ids padded, 0 kept)', () => {
    mountModal({ transaction: { ...tx, id: 7 } })
    expect(document.body.querySelector('dl').textContent).toContain('007')
    wrapper.unmount()
    mountModal({ transaction: { ...tx, id: 0 } })
    expect(document.body.querySelector('dl').textContent).toContain('000')
  })

  it('renders nothing when closed', () => {
    mountModal({ isOpen: false })
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('renders nothing without a transaction', () => {
    mountModal({ transaction: null })
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('shows description, vendor and USD amount', () => {
    mountModal()
    const text = document.body.querySelector('[role="dialog"]').textContent
    expect(text).toContain('Steel Bearing Assembly Purchase')
    expect(text).toContain('Industrial Supply Co')
    expect(text).toContain('$13,425')
    expect(text).toContain('Sep 1, 2025')
  })

  it('shows a dash for an invalid date', () => {
    mountModal({ transaction: { ...tx, date: 'not-a-date' } })
    const dd = [...document.body.querySelectorAll('dd')]
    expect(dd.some((el) => el.textContent === '-')).toBe(true)
  })

  it('converts the amount when the currency is JPY', () => {
    setLocale('ja')
    mountModal()
    expect(document.body.querySelector('[role="dialog"]').textContent).toContain('¥2,013,750')
  })

  it('emits close from the close button', async () => {
    mountModal()
    const btn = document.body.querySelector('button.close-button')
    expect(btn.getAttribute('aria-label')).toBe('Close')
    expect(btn.getAttribute('type')).toBe('button')
    btn.click()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('labels the dialog by its heading', () => {
    mountModal()
    const dialog = document.body.querySelector('[role="dialog"]')
    const heading = document.getElementById(dialog.getAttribute('aria-labelledby'))
    expect(heading.tagName).toBe('H3')
    expect(heading.textContent).toBe('Transaction details')
  })
})
