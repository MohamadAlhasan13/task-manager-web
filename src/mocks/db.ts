import type { TaskPriority, TaskStatus } from '../api/types'

/**
 * In-memory database behind the mock API (development and tests only). It holds the same
 * records as the backend's tables, and is reset to the seed below by resetDb().
 */

export interface UserRow {
  id: string
  name: string
  email: string
  password: string
  createdAt: string
}

export interface ProjectRow {
  id: string
  name: string
  description: string | null
  archived: boolean
  ownerId: string
  createdAt: string
  updatedAt: string
  version: number
}

export interface MemberRow {
  projectId: string
  userId: string
  joinedAt: string
}

export interface TaskRow {
  id: string
  projectId: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  assigneeId: string | null
  createdAt: string
  updatedAt: string
  version: number
}

export interface CommentRow {
  id: string
  taskId: string
  authorId: string
  body: string
  createdAt: string
  editedAt: string | null
  version: number
}

export interface MockDb {
  users: UserRow[]
  projects: ProjectRow[]
  members: MemberRow[]
  tasks: TaskRow[]
  comments: CommentRow[]
}

/** Seed accounts for signing in to the mock. Test values only: they exist nowhere else. */
export const SEED_PASSWORD = 'password123'

export const SEED_IDS = {
  alice: '00000000-0000-4000-8000-00000000a11c',
  bob: '00000000-0000-4000-8000-000000000b0b',
  carol: '00000000-0000-4000-8000-0000000ca201',
  website: '10000000-0000-4000-8000-000000000001',
  mobile: '10000000-0000-4000-8000-000000000002',
  intranet: '10000000-0000-4000-8000-000000000003',
  carolNotes: '10000000-0000-4000-8000-000000000004',
} as const

/** Today in UTC as YYYY-MM-DD, the backend's rule for "overdue". */
export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

function daysFromToday(days: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return todayUtc(date)
}

function timestamp(daysAgo: number, minute = 0): string {
  const date = new Date(Date.UTC(2026, 10, 1, 9, minute))
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return date.toISOString().replace('.000Z', 'Z')
}

function taskId(n: number): string {
  return `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`
}

const WEBSITE_TASKS: Array<[string, TaskStatus, TaskPriority, number | null, 'alice' | 'bob' | null]> = [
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

export function createSeed(): MockDb {
  const { alice, bob, carol, website, mobile, intranet, carolNotes } = SEED_IDS
  const users: UserRow[] = [
    { id: alice, name: 'Alice Owner', email: 'alice@example.com', password: SEED_PASSWORD, createdAt: timestamp(60) },
    { id: bob, name: 'Bob Member', email: 'bob@example.com', password: SEED_PASSWORD, createdAt: timestamp(59) },
    { id: carol, name: 'Carol Outsider', email: 'carol@example.com', password: SEED_PASSWORD, createdAt: timestamp(58) },
  ]

  const project = (id: string, name: string, description: string | null, ownerId: string, daysAgo: number, archived = false): ProjectRow => ({
    id,
    name,
    description,
    archived,
    ownerId,
    createdAt: timestamp(daysAgo),
    updatedAt: timestamp(daysAgo),
    version: archived ? 1 : 0,
  })
  const projects = [
    project(website, 'Website redesign', 'New public website for the spring launch.', alice, 40),
    project(mobile, 'Mobile app', 'Native app for customers.', bob, 30),
    project(intranet, 'Old intranet', 'Replaced by the new portal.', alice, 50, true),
    project(carolNotes, 'Carol’s notes', null, carol, 20),
  ]

  const member = (projectId: string, userId: string, daysAgo: number): MemberRow => ({ projectId, userId, joinedAt: timestamp(daysAgo) })
  const members = [
    member(website, alice, 40),
    member(website, bob, 39),
    member(mobile, bob, 30),
    member(mobile, alice, 29),
    member(intranet, alice, 50),
    member(intranet, bob, 49),
    member(carolNotes, carol, 20),
  ]

  const userId = { alice, bob }
  const tasks: TaskRow[] = WEBSITE_TASKS.map(([title, status, priority, due, assignee], index) => ({
    id: taskId(index + 1),
    projectId: website,
    title,
    description: index % 3 === 0 ? `Details for “${title}”.` : null,
    status,
    priority,
    dueDate: due === null ? null : daysFromToday(due),
    assigneeId: assignee ? userId[assignee] : null,
    createdAt: timestamp(35 - index, index),
    updatedAt: timestamp(35 - index, index),
    version: 0,
  }))
  tasks.push(
    {
      id: taskId(101),
      projectId: mobile,
      title: 'Push notifications',
      description: null,
      status: 'TODO',
      priority: 'HIGH',
      dueDate: daysFromToday(-1),
      assigneeId: alice,
      createdAt: timestamp(25),
      updatedAt: timestamp(25),
      version: 0,
    },
    {
      id: taskId(102),
      projectId: mobile,
      title: 'App store listing',
      description: 'Screenshots and description.',
      status: 'IN_PROGRESS',
      priority: 'MEDIUM',
      dueDate: daysFromToday(8),
      assigneeId: bob,
      createdAt: timestamp(24),
      updatedAt: timestamp(24),
      version: 0,
    },
    {
      id: taskId(201),
      projectId: intranet,
      title: 'Export old documents',
      description: null,
      status: 'DONE',
      priority: 'LOW',
      dueDate: null,
      assigneeId: bob,
      createdAt: timestamp(48),
      updatedAt: timestamp(48),
      version: 0,
    },
  )

  const comments: CommentRow[] = [
    { id: '30000000-0000-4000-8000-000000000001', taskId: taskId(1), authorId: alice, body: 'Please include the setup steps.', createdAt: timestamp(3), editedAt: null, version: 0 },
    { id: '30000000-0000-4000-8000-000000000002', taskId: taskId(1), authorId: bob, body: 'On it, draft by Friday.', createdAt: timestamp(2), editedAt: null, version: 0 },
  ]

  return { users, projects, members, tasks, comments }
}

/** The live mock database. Handlers change it in place. */
export const db: MockDb = createSeed()

/** Puts the seed data back (between tests, or from the browser console in development). */
export function resetDb(): void {
  Object.assign(db, createSeed())
}
