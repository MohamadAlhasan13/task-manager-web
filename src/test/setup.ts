import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { tokenStore } from '../api/tokenStore'
import { resetDb } from '../mocks/db'
import { resetRateLimit } from '../mocks/handlers'
import { server } from '../mocks/server'

// findBy/waitFor wait up to 3 s instead of 1 s: screens make several mock requests, and a busy CI
// machine running the whole suite in parallel can be slower than one test alone.
configure({ asyncUtilTimeout: 3000 })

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
