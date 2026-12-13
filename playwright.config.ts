import { defineConfig, devices } from '@playwright/test'
import { API_URL } from './e2e/support/api.ts'

/**
 * End-to-end tests: the production build against the real Spring Boot API and PostgreSQL. Start
 * the backend first (README, "End-to-end tests"); Playwright builds and serves the frontend itself.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Each worker is a browser driving the real backend. With 3 or more on a laptop that also runs
  // Java, PostgreSQL and Docker, requests stalled for 10 s and tests failed at random; 2 was
  // stable and no slower.
  workers: 2,
  // A real API over HTTP is slower than the mock: give assertions room.
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './e2e/support/global-setup.ts',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // What users get: the production bundle (never the mock), served on 5173 because the
    // backend's CORS allows that origin. Faster than the dev server, which compiles on first load.
    command: 'npm run build && npx vite preview --port 5173 --strictPort',
    url: 'http://localhost:5173',
    // Never reuse a server already on 5173: it could be `npm run dev` with the mock API.
    reuseExistingServer: false,
    env: { VITE_API_URL: API_URL },
    timeout: 120_000,
  },
})
