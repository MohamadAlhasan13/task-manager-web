import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { tokenStore } from '../api/tokenStore'
import { resetDb } from '../mocks/db'
import { resetRateLimit } from '../mocks/handlers'
import { server } from '../mocks/server'

// findBy/waitFor wait up to 5 s instead of 1 s. Screens make several mock requests one after the
// other (for example: search pause, URL update, render, request), and when the whole suite runs in
// parallel on a busy machine each step can take a second. Passing tests don't wait longer.
configure({ asyncUtilTimeout: 5000 })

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
