/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development, API calls go through the Vite server so the login
    // cookies belong to the same origin as the app.
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_URL ?? 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Run in UTC so a developer machine set to Nepal Time cannot hide
    // date conversion mistakes.
    env: { TZ: 'UTC' },
    setupFiles: ['./src/test/setup.ts'],
    // Page tests render the whole app and type into forms; on a busy machine
    // they can take longer than the 5 second default.
    testTimeout: 15000,
    css: true,
  },
})
