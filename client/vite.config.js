import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 3000
  },
  test: {
    // jsdom gives useI18n the localStorage it reads at import time
    environment: 'jsdom',
    include: ['tests/**/*.test.js']
  }
})
