/**
 * Test data through the backend's REST API: faster than clicking, and every business rule still
 * applies. Each test makes its own users and projects (unique emails), so tests never share state
 * and can run in parallel against a database that already holds data.
 */
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8081'
/** Only for throwaway e2e accounts on a local or CI database. */
export const E2E_PASSWORD = 'e2e-password-1'

export interface User {
  id: string
  name: string
  email: string
  token: string
}

export interface Project {
  id: string
  name: string
}

export interface Task {
  id: string
  title: string
  version: number
}

type Options = { body?: unknown; token?: string }

async function call<T>(method: string, path: string, expected: number, { body, token }: Options = {}): Promise<T> {
  const response = await fetch(new URL(path, API_URL), {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (response.status === 429) {
    throw new Error(
      'The API rate limit stopped the e2e setup. Start the backend with RATE_LIMIT_ENABLED=false (README, "End-to-end tests").',
    )
  }
  if (response.status !== expected) {
    throw new Error(`${method} ${path}: expected ${expected}, got ${response.status} ${await response.text()}`)
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}

let counter = 0

/** A fresh account, e.g. createUser('Owner') → "Owner 3f9k2" with a unique email. */
export async function createUser(role: string): Promise<User> {
  const suffix = `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const name = `${role} ${suffix}`
  const email = `e2e-${role.toLowerCase()}-${suffix}@example.com`
  await call('POST', '/api/auth/register', 201, { body: { name, email, password: E2E_PASSWORD } })
  const login = await call<{ accessToken: string; user: { id: string } }>('POST', '/api/auth/login', 200, {
    body: { email, password: E2E_PASSWORD },
  })
  return { id: login.user.id, name, email, token: login.accessToken }
}

export function createProject(owner: User, name: string, description?: string): Promise<Project> {
  return call('POST', '/api/projects', 201, { token: owner.token, body: { name, description } })
}

export function addMember(owner: User, project: Project, member: User): Promise<unknown> {
  return call('POST', `/api/projects/${project.id}/members`, 201, { token: owner.token, body: { email: member.email } })
}

export function createTask(
  owner: User,
  project: Project,
  task: { title: string; assigneeId?: string; priority?: 'LOW' | 'MEDIUM' | 'HIGH'; dueDate?: string },
): Promise<Task> {
  return call('POST', `/api/projects/${project.id}/tasks`, 201, { token: owner.token, body: task })
}

export function getTask(user: User, id: string): Promise<Task> {
  return call('GET', `/api/tasks/${id}`, 200, { token: user.token })
}

export function updateTask(user: User, id: string, changes: Record<string, unknown>): Promise<Task> {
  return call('PATCH', `/api/tasks/${id}`, 200, { token: user.token, body: changes })
}

export function archiveProject(owner: User, project: Project): Promise<unknown> {
  return call('POST', `/api/projects/${project.id}/archive`, 200, { token: owner.token })
}

/** YYYY-MM-DD, `days` from today in UTC (the backend's rule for overdue). */
export function dueIn(days: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
