// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { DEMO_USERS, WEBSITE_TASKS, assertLocal, dueIn } from './seed-demo.mjs'
import { SEED_PASSWORD } from '../src/mocks/db'

describe('seed:demo', () => {
  it('only seeds a backend on this machine', () => {
    for (const url of ['http://localhost:8081', 'http://127.0.0.1:8080', 'http://[::1]:8081']) {
      expect(() => assertLocal(url)).not.toThrow()
    }
    for (const url of ['https://api.example.com', 'http://10.0.0.5:8081', 'http://localhost.example.com']) {
      expect(() => assertLocal(url)).toThrow(/local backend only/)
    }
  })

  it('counts due dates from today in UTC', () => {
    const now = new Date('2026-12-31T23:30:00Z')
    expect(dueIn(1, now)).toBe('2027-01-01')
    expect(dueIn(-2, now)).toBe('2026-12-29')
    expect(dueIn(null, now)).toBeNull()
  })

  it('uses the same logins and Website tasks as the mock API', async () => {
    const { createSeed } = await import('../src/mocks/db')
    const mock = createSeed()

    expect(Object.values(DEMO_USERS).map((u) => u.email)).toEqual(mock.users.map((u) => u.email))
    expect(SEED_PASSWORD).toBe((await import('./seed-demo.mjs')).DEMO_PASSWORD)
    const website = mock.tasks.filter((t) => t.projectId === mock.projects[0].id)
    expect(WEBSITE_TASKS.map(([title, status, priority]) => [title, status, priority])).toEqual(
      website.map((t) => [t.title, t.status, t.priority]),
    )
  })
})
