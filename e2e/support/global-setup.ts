import { API_URL } from './api.ts'

/** Fails fast, with what to do, when the backend isn't running or isn't local/CI. */
export default async function globalSetup(): Promise<void> {
  const host = new URL(API_URL).hostname
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) {
    throw new Error(`E2E_API_URL must point at a local backend (got ${API_URL}): the tests create accounts.`)
  }
  try {
    const response = await fetch(new URL('/api/health', API_URL))
    if (!response.ok) throw new Error(`status ${response.status}`)
  } catch (error) {
    throw new Error(
      `The backend at ${API_URL} is not reachable (${String(error)}). Start it first (README, "End-to-end tests").`,
    )
  }
}
