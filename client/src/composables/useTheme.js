import { ref, watch } from 'vue'

const STORAGE_KEY = 'app-theme'

// Saved choice wins; otherwise follow the OS preference.
const getInitialTheme = () => {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

// Module-level state so every component shares one theme.
const theme = ref(getInitialTheme())

// The CSS tokens in App.vue key off <html data-theme="...">.
const applyTheme = (value) => {
  document.documentElement.dataset.theme = value
}

// Apply synchronously on import (before mount) to avoid a flash of the wrong theme.
applyTheme(theme.value)

watch(theme, (value) => {
  applyTheme(value)
  localStorage.setItem(STORAGE_KEY, value)
})

export function useTheme() {
  const toggle = () => {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }

  return { theme, toggle }
}
