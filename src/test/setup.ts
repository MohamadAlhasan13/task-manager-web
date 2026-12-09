import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { tokenStore } from '../api/tokenStore'
import { resetDb } from '../mocks/db'
import { resetRateLimit } from '../mocks/handlers'
import { server } from '../mocks/server'

// Every test talks to the mock API. A request it doesn't know fails the test loudly.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  tokenStore.set(null)
  server.resetHandlers()
  resetDb()
  resetRateLimit()
})

afterAll(() => server.close())
