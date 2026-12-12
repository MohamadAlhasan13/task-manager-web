import { network } from 'virtual:msw'
import { db, resetDb } from './db'
import { handlers } from './handlers'

declare global {
  interface Window {
    /** From the browser console while developing: `__mockApi.resetDb()`, `__mockApi.db`. */
    __mockApi?: { db: typeof db; resetDb: typeof resetDb }
  }
}

/**
 * Starts the mock API in the browser (development only, called from src/main.tsx).
 * The msw Vite plugin serves its service worker in development and leaves it out of
 * builds that don't use it.
 */
export async function startMockApi(): Promise<void> {
  network.configure({ handlers, onUnhandledFrame: 'bypass' })
  await network.enable()
  window.__mockApi = { db, resetDb }
}
