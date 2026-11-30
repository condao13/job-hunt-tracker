/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative base + hash routes: the build works on GitHub Pages under any repository name.
  base: './',
  test: {
    environment: 'jsdom',
    // Tests always start in demo mode, even with VITE_API_URL in .env.local. The tests for the
    // real API (server-mode.spec.tsx) switch to the HTTP client themselves, with a fake server.
    env: { VITE_API_URL: '' },
    setupFiles: ['./src/test/setup.ts'],
  },
})
