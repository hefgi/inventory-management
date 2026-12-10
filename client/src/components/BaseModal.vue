<script>
// Module-level state shared by every BaseModal instance so stacked dialogs
// cooperate: only the top-most one reacts to Escape/Tab, and the background
// scroll lock is released only when the last dialog closes.
let idCounter = 0
const openStack = []
let scrollLocks = 0
let previousBodyOverflow = ''
</script>

<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'

const props = defineProps({
  open: { type: Boolean, required: true },
  maxWidth: { type: String, default: '600px' },
  variant: { type: String, default: 'center', validator: (v) => ['center', 'drawer'].includes(v) }
})
const emit = defineEmits(['close'])

const titleId = `base-modal-title-${++idCounter}`
const dialogRef = ref(null)
const pressedOnOverlay = ref(false)

// Unique token for this instance in the open-dialog stack
const self = {}
let isActive = false
let trigger = null

const FOCUSABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), ' +
  'select:not([disabled]), textarea:not([disabled]), iframe, [contenteditable="true"], ' +
  '[tabindex]:not([tabindex="-1"])'

const isTop = () => openStack[openStack.length - 1] === self

// Only close when the press AND the release happened on the backdrop, so a
// text-selection drag that ends outside the dialog does not dismiss it.
const onOverlayClick = () => {
  if (pressedOnOverlay.value) emit('close')
  pressedOnOverlay.value = false
}

// Document-level so Escape still works if focus somehow left the dialog
const onDocKeydown = (e) => {
  if (e.key === 'Escape' && isTop()) {
    e.preventDefault()
    emit('close')
  }
}

// offsetParent is not usable here (jsdom has no layout), so filter on the
// hidden attribute and inert ancestors instead.
const getFocusables = () => {
  if (!dialogRef.value) return []
  return Array.from(dialogRef.value.querySelectorAll(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('hidden') && !el.closest('[inert]')
  )
}

// Keep Tab / Shift+Tab cycling inside the dialog
const onKeydown = (e) => {
  if (e.key !== 'Tab' || !isTop()) return
  const focusables = getFocusables()
  if (focusables.length === 0) {
    e.preventDefault() // nothing to tab to: keep focus on the dialog
    return
  }
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  const active = document.activeElement
  const inside = dialogRef.value && dialogRef.value.contains(active)

  if (e.shiftKey) {
    if (active === first || active === dialogRef.value) {
      e.preventDefault()
      last.focus()
    }
  } else if (active === last || !inside) {
    e.preventDefault()
    first.focus()
  }
}

const activate = async () => {
  if (isActive) return
  isActive = true
  trigger = document.activeElement
  if (scrollLocks++ === 0) {
    previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  openStack.push(self)
  document.addEventListener('keydown', onDocKeydown)
  await nextTick()
  // Focus the dialog itself so screen readers announce the labelled dialog
  // and the first Tab lands on its first control.
  if (isActive) dialogRef.value?.focus()
}

const deactivate = () => {
  if (!isActive) return
  isActive = false
  pressedOnOverlay.value = false
  document.removeEventListener('keydown', onDocKeydown)
  const idx = openStack.indexOf(self)
  if (idx !== -1) openStack.splice(idx, 1)
  if (--scrollLocks === 0) document.body.style.overflow = previousBodyOverflow
  // Return focus to whatever opened the dialog, if it is still on the page
  const el = trigger
  trigger = null
  if (el && el.isConnected && typeof el.focus === 'function') el.focus()
}

// immediate: a dialog mounted with open=true must also set everything up
watch(() => props.open, (open) => (open ? activate() : deactivate()), { immediate: true })

onBeforeUnmount(deactivate)
</script>

<template>
  <Teleport to="body">
    <Transition :name="variant === 'drawer' ? 'drawer' : 'modal'">
      <div
        v-if="open"
        :class="variant === 'drawer' ? 'drawer-overlay' : 'modal-overlay'"
        @mousedown="pressedOnOverlay = $event.target === $event.currentTarget"
        @click.self="onOverlayClick"
      >
        <component
          :is="variant === 'drawer' ? 'aside' : 'div'"
          ref="dialogRef"
          :class="variant === 'drawer' ? 'drawer-panel' : 'modal-container'"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          tabindex="-1"
          :style="variant === 'center' ? { maxWidth } : undefined"
          @keydown="onKeydown"
        >
          <slot :title-id="titleId" />
        </component>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-overlay {
  z-index: 2000;
}

.modal-container {
  width: calc(100vw - 32px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  outline: none;
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-active .modal-container,
.modal-leave-active .modal-container {
  transition: transform 0.2s ease;
}

.modal-enter-from .modal-container,
.modal-leave-to .modal-container {
  transform: scale(0.95);
}

.drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  justify-content: flex-end;
  background: var(--overlay-bg);
}

.drawer-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 420px;
  height: 100%;
  background: var(--color-surface);
  box-shadow: var(--shadow-md);
  outline: none;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: background-color 200ms ease;
}

.drawer-enter-active .drawer-panel,
.drawer-leave-active .drawer-panel {
  transition: transform 200ms ease;
}

.drawer-enter-from,
.drawer-leave-to {
  background: transparent;
}

.drawer-enter-from .drawer-panel,
.drawer-leave-to .drawer-panel {
  transform: translateX(100%);
}

@media (prefers-reduced-motion: reduce) {
  .modal-enter-active,
  .modal-leave-active,
  .modal-enter-active .modal-container,
  .modal-leave-active .modal-container,
  .drawer-enter-active,
  .drawer-leave-active,
  .drawer-enter-active .drawer-panel,
  .drawer-leave-active .drawer-panel {
    transition: none;
  }
}

@media (max-width: 767px) {
  .drawer-panel {
    max-width: none;
  }
}
</style>
