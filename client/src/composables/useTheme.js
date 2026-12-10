import { ref, watch } from 'vue'

const STORAGE_KEY = 'app-theme'

// Saved choice wins; otherwise follow the OS preference.
// localStorage can throw (privacy mode, blocked storage). This runs at import
// time, so an uncaught error would stop the app from mounting: fall back to the OS.
const getInitialTheme = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Storage unavailable: use the OS preference below.
  }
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
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Storage unavailable or full: the theme still applies, it just won't persist.
  }
})

export function useTheme() {
  const toggle = () => {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }

  return { theme, toggle }
}
