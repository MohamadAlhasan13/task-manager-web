#!/usr/bin/env node
/**
 * Fills a local backend with demo data through its REST API, so every business rule applies:
 * three users (owner, member, outsider), four projects, the Website tasks and two comments.
 * The data and logins match the mock API (src/mocks/db.ts), so the same demo works on both.
 *
 *   npm run seed:demo                      # http://localhost:8081
 *   npm run seed:demo -- http://host:port
 *
 * Running it again changes nothing: existing users log in, and if Alice already owns
 * "Website redesign" the script stops. To start over, reset the database
 * (task-manager-api: `docker compose down -v`, then start the API again).
 *
 * LOCAL DEVELOPMENT ONLY. The script refuses any address that isn't this machine, so the
 * well-known demo password can never end up in a shared or production database.
 */

export const DEMO_PASSWORD = 'password123'

export const DEMO_USERS = {
  alice: { name: 'Alice Owner', email: 'alice@example.com' },
  bob: { name: 'Bob Member', email: 'bob@example.com' },
  carol: { name: 'Carol Outsider', email: 'carol@example.com' },
}

/** [title, status, priority, due in days from today (null: none), assignee] — same as the mock. */
export const WEBSITE_TASKS = [
  ['Write the README', 'TODO', 'MEDIUM', 5, 'bob'],
  ['Design the home page', 'IN_PROGRESS', 'HIGH', -3, 'alice'],
  ['Choose a colour palette', 'DONE', 'LOW', -10, 'alice'],
  ['Set up the CI pipeline', 'DONE', 'HIGH', -7, 'bob'],
  ['Fix login redirect', 'TODO', 'HIGH', -2, 'bob'],
  ['Add contact form', 'TODO', 'MEDIUM', 10, null],
  ['Write privacy policy', 'IN_PROGRESS', 'LOW', 14, 'alice'],
  ['Optimise images', 'TODO', 'LOW', null, null],
  ['Accessibility audit', 'TODO', 'HIGH', 3, 'bob'],
  ['Migrate blog posts', 'IN_PROGRESS', 'MEDIUM', -1, 'bob'],
  ['Set up analytics', 'TODO', 'LOW', 21, null],
  ['Create 404 page', 'DONE', 'LOW', -5, 'alice'],
  ['Review copy on About page', 'TODO', 'MEDIUM', 2, 'alice'],
  ['Add dark mode', 'TODO', 'LOW', null, 'bob'],
  ['Mobile navigation', 'IN_PROGRESS', 'HIGH', 1, 'alice'],
  ['Newsletter sign-up', 'TODO', 'MEDIUM', 30, null],
  ['Cookie banner', 'DONE', 'MEDIUM', -12, 'bob'],
  ['Footer links', 'TODO', 'LOW', 7, 'bob'],
  ['Search page', 'TODO', 'MEDIUM', -4, null],
  ['Performance budget', 'TODO', 'HIGH', 9, 'alice'],
  ['Team page photos', 'IN_PROGRESS', 'LOW', 4, 'bob'],
  ['Social sharing cards', 'TODO', 'LOW', null, null],
  ['Staging deployment', 'DONE', 'HIGH', -8, 'alice'],
  ['Launch checklist', 'TODO', 'HIGH', 12, 'alice'],
  ['Redirect old URLs', 'TODO', 'MEDIUM', 6, 'bob'],
]

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** Only this machine: the demo password must never reach a shared database. */
export function assertLocal(baseUrl) {
  const { hostname } = new URL(baseUrl)
  if (!LOCAL_HOSTS.has(hostname)) {
    throw new Error(`Refusing to seed ${baseUrl}: demo data is for a local backend only (localhost).`)
  }
}

/** Today plus `days`, in UTC, as YYYY-MM-DD (the backend's rule for "overdue"). */
export function dueIn(days, now = new Date()) {
  if (days === null) return null
  const date = new Date(now)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function createClient(baseUrl) {
  async function call(method, path, { body, token } = {}) {
    const response = await fetch(new URL(path, baseUrl), {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    const json = text ? JSON.parse(text) : null
    return { status: response.status, json }
  }

  async function expect(method, path, status, options) {
    const response = await call(method, path, options)
    if (response.status !== status) {
      const message = response.json?.message ?? ''
      throw new Error(`${method} ${path} returned ${response.status}, expected ${status}. ${message}`.trim())
    }
    return response.json
  }

  return { call, expect }
}

/** Registers the user, or logs in if the email is taken. Returns { id, token }. */
async function signIn(api, { name, email }) {
  const registered = await api.call('POST', '/api/auth/register', { body: { name, email, password: DEMO_PASSWORD } })
  if (registered.status !== 201 && registered.status !== 409) {
    throw new Error(`Registering ${email} returned ${registered.status}: ${registered.json?.message ?? ''}`)
  }
  const login = await api.expect('POST', '/api/auth/login', 200, { body: { email, password: DEMO_PASSWORD } })
  return { id: login.user.id, token: login.accessToken, created: registered.status === 201 }
}

export async function seed(baseUrl, log = console.log) {
  assertLocal(baseUrl)
  const api = createClient(baseUrl)
  await api.expect('GET', '/api/health', 200)

  const users = {}
  for (const [key, user] of Object.entries(DEMO_USERS)) {
    users[key] = await signIn(api, user)
    log(`${users[key].created ? 'Created' : 'Found'} ${user.name} <${user.email}>`)
  }
  const as = (key) => ({ token: users[key].token })

  const existing = await api.expect('GET', '/api/projects', 200, as('alice'))
  if (existing.some((p) => p.name === 'Website redesign' && p.myRole === 'OWNER')) {
    log('Demo projects already exist; nothing to do.')
    return { users, created: false }
  }

  const createProject = (owner, name, description) =>
    api.expect('POST', '/api/projects', 201, { ...as(owner), body: { name, description } })
  const addMember = (projectId, owner, member) =>
    api.expect('POST', `/api/projects/${projectId}/members`, 201, { ...as(owner), body: { email: DEMO_USERS[member].email } })
  const createTask = (projectId, owner, [title, status, priority, due, assignee], description = null) =>
    api
      .expect('POST', `/api/projects/${projectId}/tasks`, 201, {
        ...as(owner),
        body: { title, description, priority, dueDate: dueIn(due), assigneeId: assignee ? users[assignee].id : null },
      })
      .then((task) =>
        status === 'TODO'
          ? task
          : api.expect('PATCH', `/api/tasks/${task.id}/status`, 200, { ...as(owner), body: { status, version: task.version } }),
      )

  const website = await createProject('alice', 'Website redesign', 'New public website for the spring launch.')
  await addMember(website.id, 'alice', 'bob')
  const websiteTasks = []
  for (const [index, row] of WEBSITE_TASKS.entries()) {
    websiteTasks.push(await createTask(website.id, 'alice', row, index % 3 === 0 ? `Details for “${row[0]}”.` : null))
  }
  const readme = websiteTasks[0]
  await api.expect('POST', `/api/tasks/${readme.id}/comments`, 201, { ...as('alice'), body: { body: 'Please include the setup steps.' } })
  await api.expect('POST', `/api/tasks/${readme.id}/comments`, 201, { ...as('bob'), body: { body: 'On it, draft by Friday.' } })
  log(`Created "Website redesign" with ${websiteTasks.length} tasks and 2 comments (owner Alice, member Bob)`)

  const mobile = await createProject('bob', 'Mobile app', 'Native app for customers.')
  await addMember(mobile.id, 'bob', 'alice')
  await createTask(mobile.id, 'bob', ['Push notifications', 'TODO', 'HIGH', -1, 'alice'])
  await createTask(mobile.id, 'bob', ['App store listing', 'IN_PROGRESS', 'MEDIUM', 8, 'bob'], 'Screenshots and description.')
  log('Created "Mobile app" (owner Bob, member Alice)')

  const intranet = await createProject('alice', 'Old intranet', 'Replaced by the new portal.')
  await addMember(intranet.id, 'alice', 'bob')
  await createTask(intranet.id, 'alice', ['Export old documents', 'DONE', 'LOW', null, 'bob'])
  await api.expect('POST', `/api/projects/${intranet.id}/archive`, 200, as('alice'))
  log('Created "Old intranet", archived (owner Alice, member Bob)')

  await createProject('carol', 'Carol’s notes', null)
  log('Created "Carol’s notes" (owner Carol, no members): Carol sees none of the others')

  return { users, created: true }
}

const isMain = process.argv[1] && import.meta.url === new URL(`file:///${process.argv[1].replace(/\\/g, '/').replace(/^\//, '')}`).href
if (isMain) {
  const baseUrl = process.argv[2] ?? process.env.API_URL ?? 'http://localhost:8081'
  seed(baseUrl)
    .then(({ created }) => {
      console.log(created ? `Done. Sign in as any of them with the demo password (see README).` : 'Done.')
    })
    .catch((error) => {
      console.error(`seed:demo failed: ${error.message}`)
      process.exit(1)
    })
}
