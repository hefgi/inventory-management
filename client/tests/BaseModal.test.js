import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import BaseModal from '../src/components/BaseModal.vue'

// Host page: a trigger button that opens a BaseModal with a title and two buttons.
// Transitions are stubbed so the dialog leaves the DOM as soon as it closes.
const Host = defineComponent({
  setup() {
    const open = ref(false)
    return () => [
      h(
        'button',
        {
          id: 'trigger',
          onClick: () => {
            open.value = true
          }
        },
        'Open'
      ),
      h(
        BaseModal,
        {
          open: open.value,
          onClose: () => {
            open.value = false
          }
        },
        {
          default: ({ titleId }) => [
            h('h3', { id: titleId }, 'Dialog title'),
            h('button', { id: 'first' }, 'First'),
            h('button', { id: 'last' }, 'Last')
          ]
        }
      )
    ]
  }
})

const flush = async () => {
  await nextTick()
  await nextTick()
}

const mountHost = () =>
  mount(Host, {
    attachTo: document.body,
    global: { stubs: { transition: true } }
  })

const openDialog = async (wrapper) => {
  const trigger = document.getElementById('trigger')
  trigger.focus()
  await wrapper.find('#trigger').trigger('click')
  await flush()
  return document.querySelector('[role="dialog"]')
}

const pressKey = (el, key, opts = {}) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts }))
}

let wrapper
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  document.body.style.overflow = ''
})

describe('BaseModal', () => {
  it('renders an accessible dialog labelled by its title', async () => {
    wrapper = mountHost()
    const dialog = await openDialog(wrapper)

    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const title = document.getElementById(dialog.getAttribute('aria-labelledby'))
    expect(title?.textContent).toBe('Dialog title')
  })

  it('moves focus into the dialog and locks background scroll', async () => {
    wrapper = mountHost()
    const dialog = await openDialog(wrapper)

    expect(dialog.contains(document.activeElement)).toBe(true)
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    wrapper = mountHost()
    const dialog = await openDialog(wrapper)

    pressKey(dialog, 'Escape')
    await flush()

    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement?.id).toBe('trigger')
    expect(document.body.style.overflow).toBe('')
  })

  it('traps Tab and Shift+Tab inside the dialog', async () => {
    wrapper = mountHost()
    const dialog = await openDialog(wrapper)
    const first = document.getElementById('first')
    const last = document.getElementById('last')

    last.focus()
    pressKey(last, 'Tab')
    expect(document.activeElement).toBe(first)

    pressKey(first, 'Tab', { shiftKey: true })
    expect(document.activeElement).toBe(last)

    // Shift+Tab from the dialog itself (its focus right after opening) wraps to the end
    dialog.focus()
    pressKey(dialog, 'Tab', { shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('closes on an overlay click but not on a click inside the dialog', async () => {
    wrapper = mountHost()
    const dialog = await openDialog(wrapper)

    dialog.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()

    const overlay = dialog.parentElement
    overlay.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement?.id).toBe('trigger')
  })
})
