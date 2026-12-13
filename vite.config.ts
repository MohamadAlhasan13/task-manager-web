import react from '@vitejs/plugin-react'
import { msw } from 'msw/vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // msw(): serves the mock API's service worker in development (see src/mocks/browser.ts).
  plugins: [react(), msw()],
  server: {
    port: 5173,
    strictPort: true, // the backend's CORS allows exactly this origin
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // e2e/ holds Playwright tests (npm run e2e), which need the real backend.
    exclude: ['**/node_modules/**', 'e2e/**'],
    // Screen tests type into forms and wait for several mock requests; give slow CI machines room.
    testTimeout: 15_000,
    // tokens.test.ts reads the design tokens as text to check their contrast.
    css: { include: [/styles\/tokens\.css/] },
  },
})
