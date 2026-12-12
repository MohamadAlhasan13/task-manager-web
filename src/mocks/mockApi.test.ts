import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { authApi, commentsApi, membersApi, projectsApi, tasksApi } from '../api/endpoints'
import { isStaleVersionError } from '../api/errors'
import { tokenStore } from '../api/tokenStore'
import { db, SEED_IDS, SEED_PASSWORD } from './db'
import { AUTH_LIMIT_PER_MINUTE, MSG, tokenFor } from './handlers'

/**
 * Contract tests: the app's real endpoint functions against the mock API. They pin the rules
 * the screens rely on, which are the backend's rules (API outline, ProjectAccess, services).
 */

const { alice, bob, carol, website, mobile, intranet } = SEED_IDS
const README_TASK = '20000000-0000-4000-8000-000000000001' // assigned to Bob, in Website
const HOME_PAGE_TASK = '20000000-0000-4000-8000-000000000002' // assigned to Alice, in Website
const ARCHIVED_TASK = '20000000-0000-4000-8000-000000000201'

const signInAs = (userId: string) => tokenStore.set(tokenFor(userId))

async function apiError(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  if (!(error instanceof ApiError)) throw new Error(`expected an ApiError, got ${String(error)}`)
  return error
}

describe('auth', () => {
  it('logs in a seed user (email trimmed and lowercased) and returns a Bearer token', async () => {
    const response = await authApi.login({ email: '  ALICE@example.com ', password: SEED_PASSWORD })

    expect(response).toMatchObject({ tokenType: 'Bearer', user: { id: alice, name: 'Alice Owner' } })
    signInAs(alice)
    expect(response.accessToken).toBe(tokenStore.get())
    await expect(authApi.me()).resolves.toMatchObject({ email: 'alice@example.com' })
  })

  it('answers 401 "Invalid email or password" for a wrong password', async () => {
    const error = await apiError(authApi.login({ email: 'alice@example.com', password: 'wrong-password' }))

    expect(error.status).toBe(401)
    expect(error.message).toBe(MSG.invalidCredentials)
  })

  it('answers 401 without a token', async () => {
    const error = await apiError(projectsApi.list())

    expect(error.status).toBe(401)
    expect(error.body?.message).toBe(MSG.authRequired)
  })

  it('registers a new user, and reports field errors and a taken email', async () => {
    await expect(authApi.register({ name: ' Dana ', email: 'Dana@Example.com', password: 'longenough' })).resolves.toMatchObject({
      name: 'Dana',
      email: 'dana@example.com',
    })

    const invalid = await apiError(authApi.register({ name: ' ', email: 'not-an-email', password: 'short' }))
    expect(invalid.status).toBe(400)
    expect(invalid.body?.fieldErrors).toEqual({
      name: 'must not be blank',
      email: 'must be a well-formed email address',
      password: 'size must be between 8 and 72',
    })

    const taken = await apiError(authApi.register({ name: 'Alice 2', email: 'alice@example.com', password: 'longenough' }))
    expect(taken.status).toBe(409)
    expect(taken.message).toBe(MSG.emailTaken)
  })

  it(`limits login and register to ${AUTH_LIMIT_PER_MINUTE} attempts a minute (429 with Retry-After)`, async () => {
    for (let i = 0; i < AUTH_LIMIT_PER_MINUTE; i++) {
      await apiError(authApi.login({ email: 'alice@example.com', password: 'wrong-password' }))
    }

    const error = await apiError(authApi.login({ email: 'alice@example.com', password: SEED_PASSWORD }))
    expect(error.status).toBe(429)
    expect(error.message).toBe(MSG.tooManyRequests)
    expect(error.retryAfterSeconds).toBeGreaterThan(0)
  })
})

describe('projects and access rules', () => {
  it('lists only my projects, newest first, with my role and member count', async () => {
    signInAs(alice)

    const projects = await projectsApi.list()

    expect(projects.map((p) => [p.name, p.myRole, p.memberCount, p.archived])).toEqual([
      ['Mobile app', 'MEMBER', 2, false],
      ['Website redesign', 'OWNER', 2, false],
      ['Old intranet', 'OWNER', 2, true],
    ])
    expect((await projectsApi.list(true)).map((p) => p.name)).toEqual(['Old intranet'])
    expect((await projectsApi.list(false)).map((p) => p.name)).toEqual(['Mobile app', 'Website redesign'])
  })

  it('creates a project owned by me, with me as its only member', async () => {
    signInAs(carol)

    const project = await projectsApi.create({ name: '  Garden  ', description: '   ' })

    expect(project).toMatchObject({ name: 'Garden', description: null, myRole: 'OWNER', archived: false, version: 0 })
    await expect(membersApi.list(project.id)).resolves.toEqual([expect.objectContaining({ userId: carol, owner: true })])
  })

  it('answers 404 to an outsider, the same as for a project that does not exist', async () => {
    signInAs(carol)

    const outsider = await apiError(projectsApi.get(website))
    const missing = await apiError(projectsApi.get('10000000-0000-4000-8000-0000000000ff'))

    expect([outsider.status, outsider.message]).toEqual([404, MSG.projectNotFound])
    expect([missing.status, missing.message]).toEqual([404, MSG.projectNotFound])
    expect((await apiError(tasksApi.get(README_TASK))).message).toBe(MSG.taskNotFound)
  })

  it('checks in the backend order: 404 member, then 409 archived, then 403 owner', async () => {
    signInAs(bob)

    const archived = await apiError(projectsApi.update(intranet, { name: 'X', version: 0 }))
    const notOwner = await apiError(projectsApi.update(website, { name: 'X', version: 0 }))

    expect([archived.status, archived.message]).toEqual([409, MSG.projectArchived])
    expect([notOwner.status, notOwner.message]).toEqual([403, MSG.ownerOnly])
  })

  it('rejects a stale project version with 409 and changes nothing', async () => {
    signInAs(alice)
    const before = await projectsApi.get(website)

    const updated = await projectsApi.update(website, { name: 'Website 2.0', version: before.version })
    const stale = await apiError(projectsApi.update(website, { description: 'Lost update', version: before.version }))

    expect(updated.version).toBe(before.version + 1)
    expect(stale.status).toBe(409)
    expect(stale.message).toBe(MSG.projectChanged)
    expect(isStaleVersionError(stale)).toBe(true)
    expect((await projectsApi.get(website)).description).toBe(before.description)
  })

  it('archives once; a second archive is 409 "already archived"', async () => {
    signInAs(alice)

    await expect(projectsApi.archive(website)).resolves.toMatchObject({ archived: true })
    const again = await apiError(projectsApi.archive(website))
    expect(again.message).toBe(MSG.alreadyArchived)
    // Archived projects can still be read, but not changed.
    await expect(tasksApi.list(website)).resolves.toMatchObject({ totalElements: 25 })
    expect((await apiError(commentsApi.add(README_TASK, { body: 'hi' }))).status).toBe(409)
  })

  it('restores an archived project for its owner only, in the backend order (D-47)', async () => {
    signInAs(carol)
    expect((await apiError(projectsApi.unarchive(intranet))).status).toBe(404)
    signInAs(bob)
    const member = await apiError(projectsApi.unarchive(intranet))
    expect([member.status, member.message]).toEqual([403, MSG.ownerOnly])

    signInAs(alice)
    const before = await projectsApi.get(intranet)
    const restored = await projectsApi.unarchive(intranet)
    expect(restored).toMatchObject({ archived: false, version: before.version + 1 })
    const again = await apiError(projectsApi.unarchive(intranet))
    expect([again.status, again.message]).toEqual([409, MSG.notArchived])
    // It can be changed again.
    await expect(projectsApi.update(intranet, { name: 'Intranet v2', version: restored.version })).resolves.toMatchObject({
      name: 'Intranet v2',
    })
  })
})

describe('members', () => {
  it('lists the owner first, then by name', async () => {
    signInAs(bob)

    const members = await membersApi.list(mobile)

    expect(members.map((m) => [m.name, m.owner])).toEqual([
      ['Bob Member', true],
      ['Alice Owner', false],
    ])
  })

  it('adds an existing user by email, and reports unknown users and existing members', async () => {
    signInAs(alice)

    await expect(membersApi.add(website, { email: ' CAROL@example.com ' })).resolves.toMatchObject({ userId: carol, owner: false })
    expect((await apiError(membersApi.add(website, { email: 'nobody@example.com' }))).message).toBe(MSG.noSuchUser)
    expect((await apiError(membersApi.add(website, { email: 'bob@example.com' }))).message).toBe(MSG.alreadyMember)
  })

  it('unassigns a removed member’s tasks (bumping their version), and never removes the owner', async () => {
    signInAs(alice)
    const before = await tasksApi.get(README_TASK)

    await membersApi.remove(website, bob)

    const after = await tasksApi.get(README_TASK)
    expect(after.assignee).toBeNull()
    expect(after.version).toBe(before.version + 1)
    expect((await apiError(membersApi.remove(website, alice))).message).toBe(MSG.ownerCannotLeave)
    expect((await apiError(membersApi.remove(website, bob))).message).toBe(MSG.memberNotFound)
  })
})

describe('tasks', () => {
  it('pages 20 at a time by default, newest first', async () => {
    signInAs(bob)

    const first = await tasksApi.list(website)
    const second = await tasksApi.list(website, { page: 1 })

    expect(first).toMatchObject({ page: 0, size: 20, totalElements: 25, totalPages: 2 })
    expect(first.content).toHaveLength(20)
    expect(second.content).toHaveLength(5)
    const created = [...first.content, ...second.content].map((t) => t.createdAt)
    expect(created).toEqual([...created].sort().reverse())
  })

  it('combines search, status, priority and assignee filters', async () => {
    signInAs(bob)

    const search = await tasksApi.list(website, { q: 'PAGE' })
    const highTodo = await tasksApi.list(website, { status: 'TODO', priority: 'HIGH' })
    const unassigned = await tasksApi.list(website, { assigneeId: 'none' })
    const bobs = await tasksApi.list(website, { assigneeId: bob, size: 100 })

    expect(search.content.map((t) => t.title).sort()).toEqual([
      'Create 404 page',
      'Design the home page',
      'Review copy on About page',
      'Search page',
      'Team page photos',
    ])
    expect(highTodo.content.every((t) => t.status === 'TODO' && t.priority === 'HIGH')).toBe(true)
    expect(highTodo.totalElements).toBe(4)
    expect(unassigned.content.every((t) => t.assignee === null)).toBe(true)
    expect(unassigned.totalElements).toBe(6)
    expect(bobs.content.every((t) => t.assignee?.id === bob)).toBe(true)
  })

  it('sorts by due date with tasks without one last, in both directions', async () => {
    signInAs(bob)

    for (const sort of ['dueDate,asc', 'dueDate,desc'] as const) {
      const { content } = await tasksApi.list(website, { sort, size: 100 })
      const dated = content.filter((t) => t.dueDate !== null).map((t) => t.dueDate as string)
      expect(content.slice(dated.length).every((t) => t.dueDate === null)).toBe(true)
      expect(dated).toEqual(sort === 'dueDate,asc' ? [...dated].sort() : [...dated].sort().reverse())
    }
  })

  it('rejects a bad sort or filter with 400', async () => {
    signInAs(bob)

    expect((await apiError(tasksApi.list(website, { sort: 'title,asc' as never }))).message).toBe(MSG.badSort)
    expect((await apiError(tasksApi.list(website, { assigneeId: 'bob' }))).message).toBe(MSG.badAssignee)
    expect((await apiError(tasksApi.list(website, { size: 101 }))).status).toBe(400)
  })

  it('marks open tasks with a past due date as overdue', async () => {
    signInAs(alice)

    const { content } = await tasksApi.list(website, { size: 100 })

    const today = new Date().toISOString().slice(0, 10)
    for (const task of content) {
      expect(task.overdue).toBe(task.dueDate !== null && task.dueDate < today && task.status !== 'DONE')
    }
    expect(content.some((t) => t.overdue)).toBe(true)
  })

  it('creates a task (owner only, assignee must be a member)', async () => {
    signInAs(alice)

    const task = await tasksApi.create(website, { title: ' New task ', assigneeId: bob, dueDate: '2030-01-31' })

    expect(task).toMatchObject({ title: 'New task', status: 'TODO', priority: 'MEDIUM', assignee: { id: bob }, version: 0 })
    expect((await apiError(tasksApi.create(website, { title: 'X', assigneeId: carol }))).message).toBe(MSG.assigneeNotMember)
    expect((await apiError(tasksApi.create(website, { title: '  ' }))).body?.fieldErrors).toEqual({ title: 'must not be blank' })
    signInAs(bob)
    expect((await apiError(tasksApi.create(website, { title: 'X' }))).status).toBe(403)
  })

  it('PATCH changes only the fields sent; null clears optional fields but not title', async () => {
    signInAs(alice)
    const before = await tasksApi.get(README_TASK)

    const after = await tasksApi.update(README_TASK, { dueDate: null, assigneeId: null, version: before.version })

    expect(after).toMatchObject({ title: before.title, priority: before.priority, dueDate: null, assignee: null })
    expect(after.version).toBe(before.version + 1)
    expect((await apiError(tasksApi.update(README_TASK, { title: null as never, version: after.version }))).message).toBe("title can't be null")
  })

  it('rejects a stale task version on edit and on status change', async () => {
    signInAs(alice)
    const { version } = await tasksApi.get(README_TASK)
    await tasksApi.changeStatus(README_TASK, { status: 'IN_PROGRESS', version })

    const edit = await apiError(tasksApi.update(README_TASK, { title: 'Old copy', version }))
    const status = await apiError(tasksApi.changeStatus(README_TASK, { status: 'DONE', version }))

    for (const error of [edit, status]) {
      expect(error.status).toBe(409)
      expect(error.message).toBe(MSG.taskChanged)
      expect(isStaleVersionError(error)).toBe(true)
    }
  })

  it('requires the version on every change, so no request can skip the stale check (D-44)', async () => {
    signInAs(alice)
    const before = await tasksApi.get(README_TASK)
    const missing = [
      await apiError(tasksApi.update(README_TASK, { title: 'Overwrite' } as never)),
      await apiError(tasksApi.changeStatus(README_TASK, { status: 'DONE' } as never)),
      await apiError(projectsApi.update(website, { name: 'Overwrite' } as never)),
    ]

    for (const error of missing) {
      expect(error.status).toBe(400)
      expect(error.body?.fieldErrors).toEqual({ version: 'must not be null' })
    }
    expect(await tasksApi.get(README_TASK)).toEqual(before)
    expect((await projectsApi.get(website)).name).toBe('Website redesign')
  })

  it('lets the assignee change status, but not other members', async () => {
    signInAs(bob)

    const { version } = await tasksApi.get(README_TASK)
    await expect(tasksApi.changeStatus(README_TASK, { status: 'DONE', version })).resolves.toMatchObject({ status: 'DONE', overdue: false })
    const error = await apiError(tasksApi.changeStatus(HOME_PAGE_TASK, { status: 'DONE', version: 0 }))
    expect([error.status, error.message]).toEqual([403, MSG.ownerOrAssignee])
    expect((await apiError(tasksApi.update(README_TASK, { title: 'Mine now', version }))).status).toBe(403)
  })

  it('deletes a task with its comments; tasks in archived projects cannot be deleted', async () => {
    signInAs(alice)
    expect(db.comments.some((c) => c.taskId === README_TASK)).toBe(true)

    await tasksApi.remove(README_TASK)

    expect((await apiError(tasksApi.get(README_TASK))).status).toBe(404)
    expect(db.comments.some((c) => c.taskId === README_TASK)).toBe(false)
    expect((await apiError(tasksApi.remove(ARCHIVED_TASK))).message).toBe(MSG.projectArchived)
  })
})

describe('comments and dashboard', () => {
  it('lists comments oldest first and adds a trimmed comment as me', async () => {
    signInAs(bob)

    const added = await commentsApi.add(README_TASK, { body: '  Done!  ' })
    const comments = await commentsApi.list(README_TASK)

    expect(added).toMatchObject({ body: 'Done!', author: { id: bob } })
    expect(comments.map((c) => c.body)).toEqual(['Please include the setup steps.', 'On it, draft by Friday.', 'Done!'])
    expect((await apiError(commentsApi.add(README_TASK, { body: '   ' }))).body?.fieldErrors).toEqual({ body: 'must not be blank' })
  })

  it('lets only the author edit and delete a comment, with the version (D-48)', async () => {
    signInAs(bob)
    const mine = (await commentsApi.list(README_TASK)).find((c) => c.author.id === bob)!
    const alices = (await commentsApi.list(README_TASK)).find((c) => c.author.id === alice)!
    expect(mine).toMatchObject({ editedAt: null, version: 0 })

    const edited = await commentsApi.update(README_TASK, mine.id, { body: ' Better ', version: 0 })
    expect(edited).toMatchObject({ body: 'Better', version: 1 })
    expect(edited.editedAt).toEqual(expect.any(String))

    const stale = await apiError(commentsApi.update(README_TASK, mine.id, { body: 'Old', version: 0 }))
    expect([stale.status, stale.message]).toEqual([409, MSG.commentChanged])
    expect(isStaleVersionError(stale)).toBe(true)
    const noVersion = await apiError(commentsApi.update(README_TASK, mine.id, { body: 'X' } as never))
    expect(noVersion.body?.fieldErrors).toEqual({ version: 'must not be null' })

    // Not the author: 403 (the owner too); an outsider 404; a comment of another task 404.
    const notMine = await apiError(commentsApi.remove(README_TASK, alices.id))
    expect([notMine.status, notMine.message]).toEqual([403, MSG.authorOnly])
    signInAs(alice)
    expect((await apiError(commentsApi.update(README_TASK, mine.id, { body: 'X', version: 1 }))).status).toBe(403)
    signInAs(carol)
    expect((await apiError(commentsApi.remove(README_TASK, mine.id))).message).toBe(MSG.taskNotFound)
    signInAs(bob)
    expect((await apiError(commentsApi.remove(HOME_PAGE_TASK, mine.id))).message).toBe(MSG.commentNotFound)

    await commentsApi.remove(README_TASK, mine.id)
    expect((await commentsApi.list(README_TASK)).map((c) => c.id)).toEqual([alices.id])
  })

  it('keeps comments of an archived project as they are', async () => {
    signInAs(alice)
    const [comment] = await commentsApi.list(README_TASK)
    await projectsApi.archive(website)

    expect((await apiError(commentsApi.update(README_TASK, comment.id, { body: 'X', version: 0 }))).message).toBe(MSG.projectArchived)
    expect((await apiError(commentsApi.remove(README_TASK, comment.id))).status).toBe(409)
  })

  it('counts every status, lists overdue tasks oldest first and my open tasks', async () => {
    signInAs(bob)

    const dashboard = await projectsApi.dashboard(website)

    const total = Object.values(dashboard.statusCounts).reduce((sum, n) => sum + n, 0)
    expect(total).toBe(25)
    expect(Object.keys(dashboard.statusCounts).sort()).toEqual(['DONE', 'IN_PROGRESS', 'TODO'])
    expect(dashboard.overdueTasks).toHaveLength(dashboard.overdueCount)
    expect(dashboard.overdueTasks.every((t) => t.overdue)).toBe(true)
    const due = dashboard.overdueTasks.map((t) => t.dueDate as string)
    expect(due).toEqual([...due].sort())
    expect(dashboard.myTasks.every((t) => t.assignee?.id === bob && t.status !== 'DONE')).toBe(true)
    expect(dashboard.myTaskCount).toBe(dashboard.myTasks.length)
  })
})
