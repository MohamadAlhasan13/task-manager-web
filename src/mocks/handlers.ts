import { delay, http, HttpResponse, type JsonBodyType } from 'msw'
import { API_BASE_URL } from '../api/client'
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type ApiErrorBody,
  type CommentResponse,
  type DashboardResponse,
  type MemberResponse,
  type PageResponse,
  type ProjectResponse,
  type ProjectRole,
  type ProjectSummary,
  type TaskPriority,
  type TaskResponse,
  type TaskStatus,
  type UserResponse,
  type UserSummary,
} from '../api/types'
import { db, todayUtc, type CommentRow, type ProjectRow, type TaskRow, type UserRow } from './db'

/**
 * Mock of the Spring Boot API for development and tests (MSW). It follows the backend's rules
 * and messages (API outline, ProjectAccess, the services) so screens can be built and tested
 * before Phase 4 connects the real API:
 *  - 401 without a valid token; 404 when the item is missing or the user isn't a member;
 *    then 409 when the project is archived; then 403 for owner-only actions.
 *  - 400 with fieldErrors for invalid bodies (a missing `version` too, D-44); 409 for a stale `version`.
 *  - 429 after too many login/register attempts in one minute.
 */

const url = (path: string) => `${API_BASE_URL}${path}`

/** Error messages, copied from the backend. */
export const MSG = {
  authRequired: 'Authentication required',
  invalidCredentials: 'Invalid email or password',
  emailTaken: 'Email is already registered',
  validationFailed: 'Validation failed',
  projectNotFound: 'Project not found',
  projectArchived: "Project is archived and can't be changed",
  alreadyArchived: 'Project is already archived',
  notArchived: 'Project is not archived',
  ownerOnly: 'Only the project owner can do this',
  projectChanged: 'This project was changed by someone else. Reload it and try again.',
  noSuchUser: 'No user with this email',
  alreadyMember: 'User is already a member of this project',
  ownerCannotLeave: "The project owner can't be removed",
  memberNotFound: 'Member not found',
  taskNotFound: 'Task not found',
  assigneeNotMember: 'Assignee must be a member of this project',
  ownerOrAssignee: 'Only the project owner or the assignee can change the status',
  taskChanged: 'This task was changed by someone else. Reload it and try again.',
  commentNotFound: 'Comment not found',
  authorOnly: 'Only the author can change this comment',
  commentChanged: 'This comment was changed since you opened it. Reload it and try again.',
  tooManyRequests: 'Too many requests, please try again later',
  malformedBody: 'Malformed request body',
  badSort: 'sort must be createdAt or dueDate, optionally followed by ,asc or ,desc',
  badAssignee: 'assigneeId must be a user id or none',
} as const

/** Same limit as the backend default (RATE_LIMIT_AUTH_PER_MINUTE). */
export const AUTH_LIMIT_PER_MINUTE = 20
const authAttempts = { windowStart: 0, count: 0 }

/** Clears the rate-limit counter (between tests). */
export function resetRateLimit(): void {
  authAttempts.windowStart = 0
  authAttempts.count = 0
}

// ---- Errors ----

const ERROR_NAMES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  429: 'Too Many Requests',
}

/** Thrown inside a handler; turned into the backend's error body by `route`. */
class HttpError extends Error {
  readonly status: number
  readonly fieldErrors?: Record<string, string>
  readonly headers?: Record<string, string>

  constructor(status: number, message: string, fieldErrors?: Record<string, string>, headers?: Record<string, string>) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
    this.headers = headers
  }
}

const fail = (status: number, message: string, fieldErrors?: Record<string, string>, headers?: Record<string, string>) =>
  new HttpError(status, message, fieldErrors, headers)

function errorResponse(error: HttpError, request: Request) {
  const body: ApiErrorBody = {
    timestamp: new Date().toISOString(),
    status: error.status,
    error: ERROR_NAMES[error.status] ?? 'Error',
    message: error.message,
    path: new URL(request.url).pathname,
    ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
  }
  return json(body, { status: error.status, headers: error.headers })
}

/** HttpResponse.json for our typed records (MSW's JsonBodyType doesn't accept interfaces). */
function json(body: unknown, init?: ResponseInit) {
  return HttpResponse.json(body as JsonBodyType, init)
}

type Params = Record<string, string | readonly string[] | undefined>
interface Ctx {
  request: Request
  params: Params
}

/** Wraps a handler: realistic latency in the browser (none in Node), and HttpError -> error response. */
function route(handler: (ctx: Ctx) => Promise<Response> | Response) {
  return async ({ request, params }: { request: Request; params: Params }) => {
    await delay()
    try {
      return await handler({ request, params })
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error, request)
      throw error
    }
  }
}

const param = (ctx: Ctx, name: string) => String(ctx.params[name])

// ---- Auth ----

const TOKEN_PREFIX = 'mock-token.'

/** The mock's access token for a user. Only the mock accepts it. */
export function tokenFor(userId: string): string {
  return `${TOKEN_PREFIX}${userId}`
}

function currentUser(request: Request): UserRow {
  const header = request.headers.get('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  const user = token.startsWith(TOKEN_PREFIX)
    ? db.users.find((u) => u.id === token.slice(TOKEN_PREFIX.length))
    : undefined
  if (!user) throw fail(401, MSG.authRequired, undefined, { 'WWW-Authenticate': 'Bearer' })
  return user
}

function countAuthAttempt(): void {
  const nowMs = Date.now()
  if (nowMs - authAttempts.windowStart >= 60_000) {
    authAttempts.windowStart = nowMs
    authAttempts.count = 0
  }
  authAttempts.count++
  if (authAttempts.count > AUTH_LIMIT_PER_MINUTE) {
    const retryAfter = Math.max(1, Math.ceil((authAttempts.windowStart + 60_000 - nowMs) / 1000))
    throw fail(429, MSG.tooManyRequests, undefined, { 'Retry-After': String(retryAfter) })
  }
}

// ---- Validation (Bean Validation's default messages) ----

type Body = Record<string, unknown>

async function readBody(request: Request): Promise<Body> {
  try {
    const value: unknown = await request.json()
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Body
  } catch {
    // fall through to the 400 below
  }
  throw fail(400, MSG.malformedBody)
}

class Validator {
  readonly errors: Record<string, string> = {}

  add(field: string, message: string) {
    this.errors[field] ??= message
  }

  /** Optional string: absent or null is fine. */
  optionalText(body: Body, field: string, max: number): string | null | undefined {
    const value = body[field]
    if (value === undefined || value === null) return value
    if (typeof value !== 'string') {
      this.add(field, 'must be a string')
      return undefined
    }
    if (value.length > max) this.add(field, `size must be between 0 and ${max}`)
    return value
  }

  requiredText(body: Body, field: string, max: number, min = 0): string {
    const value = this.optionalText(body, field, max)
    if (typeof value !== 'string' || value.trim() === '') {
      this.add(field, 'must not be blank')
      return ''
    }
    if (min > 0 && value.length < min) this.add(field, `size must be between ${min} and ${max}`)
    return value
  }

  email(field: string, value: string) {
    if (value && !/^[^\s@]+@[^\s@]+$/.test(value)) this.add(field, 'must be a well-formed email address')
  }

  notBlankIfPresent(body: Body, field: string) {
    const value = body[field]
    if (typeof value === 'string' && value.trim() === '') this.add(field, 'must not be blank')
  }

  /** Required on every change (backend D-44), so no request can skip the stale-version check. */
  version(body: Body): number {
    const value = body.version
    if (value === undefined || value === null) {
      this.add('version', 'must not be null')
      return -1
    }
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      this.add('version', 'must be greater than or equal to 0')
      return -1
    }
    return value
  }

  check() {
    if (Object.keys(this.errors).length > 0) throw fail(400, MSG.validationFailed, this.errors)
  }
}

const blankToNull = (value: unknown) => {
  const stripped = typeof value === 'string' ? value.trim() : ''
  return stripped ? stripped : null
}
const normalizeEmail = (value: unknown) => (typeof value === 'string' ? value.trim().toLowerCase() : value)
const now = () => new Date().toISOString()
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

function parseEnum<T extends string>(values: readonly T[], value: unknown): T | undefined {
  return values.includes(value as T) ? (value as T) : undefined
}

/** null when absent, false when not a valid YYYY-MM-DD date. */
function parseDueDate(value: unknown): string | null | false {
  if (value === undefined || value === null) return null
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : false
}

// ---- Rows to API responses ----

function userRow(id: string): UserRow {
  const user = db.users.find((u) => u.id === id)
  if (!user) throw new Error(`mock db: no user ${id}`)
  return user
}

const toUser = ({ id, name, email, createdAt }: UserRow): UserResponse => ({ id, name, email, createdAt })
const toSummary = ({ id, name, email }: UserRow): UserSummary => ({ id, name, email })

function toProject(project: ProjectRow, role: ProjectRole): ProjectResponse {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    archived: project.archived,
    owner: toSummary(userRow(project.ownerId)),
    myRole: role,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    version: project.version,
  }
}

function toTask(task: TaskRow): TaskResponse {
  return {
    id: task.id,
    projectId: task.projectId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    assignee: task.assigneeId ? toSummary(userRow(task.assigneeId)) : null,
    overdue: task.dueDate !== null && task.dueDate < todayUtc() && task.status !== 'DONE',
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    version: task.version,
  }
}

// ---- Access rules (backend ProjectAccess, in the same order) ----

const isMember = (projectId: string, userId: string) =>
  db.members.some((m) => m.projectId === projectId && m.userId === userId)

interface Access {
  project: ProjectRow
  role: ProjectRole
}

/** 404 when the project is missing or the user isn't a member: outsiders can't tell the two apart. */
function requireMember(projectId: string, userId: string, notFound: string = MSG.projectNotFound): Access {
  const project = db.projects.find((p) => p.id === projectId)
  if (!project || !isMember(project.id, userId)) throw fail(404, notFound)
  return { project, role: project.ownerId === userId ? 'OWNER' : 'MEMBER' }
}

function requireNotArchived(access: Access, message: string = MSG.projectArchived): Access {
  if (access.project.archived) throw fail(409, message)
  return access
}

function requireOwner(access: Access): Access {
  if (access.role !== 'OWNER') throw fail(403, MSG.ownerOnly)
  return access
}

function loadTask(taskId: string, userId: string): { task: TaskRow; access: Access } {
  const task = db.tasks.find((t) => t.id === taskId)
  if (!task) throw fail(404, MSG.taskNotFound)
  return { task, access: requireMember(task.projectId, userId, MSG.taskNotFound) }
}

function requireAssigneeMember(projectId: string, assigneeId: unknown): string {
  if (typeof assigneeId !== 'string' || !isMember(projectId, assigneeId)) throw fail(400, MSG.assigneeNotMember)
  return assigneeId
}

/** Every change bumps updatedAt and the optimistic-locking version (D-43). */
function touch(row: { updatedAt: string; version: number }) {
  row.updatedAt = now()
  row.version++
}

// ---- Task list query (backend TaskController.toFilter and TaskSort.parse) ----

function byDueDate(direction: 'asc' | 'desc') {
  return (a: TaskRow, b: TaskRow) => {
    if (a.dueDate === b.dueDate) return a.id.localeCompare(b.id)
    if (a.dueDate === null) return 1 // no due date always last
    if (b.dueDate === null) return -1
    const order = a.dueDate.localeCompare(b.dueDate)
    return direction === 'asc' ? order : -order
  }
}

function byCreatedAt(direction: 'asc' | 'desc') {
  return (a: TaskRow, b: TaskRow) => {
    const order = a.createdAt.localeCompare(b.createdAt)
    return (direction === 'asc' ? order : -order) || a.id.localeCompare(b.id)
  }
}

function parseTaskQuery(search: URLSearchParams) {
  const q = search.get('q') ?? ''
  if (q.length > 200) throw fail(400, MSG.validationFailed)

  const statusParam = search.get('status')
  const status = statusParam ? parseEnum(TASK_STATUSES, statusParam) : undefined
  if (statusParam && !status) throw fail(400, "Invalid value for parameter 'status'")

  const priorityParam = search.get('priority')
  const priority: TaskPriority | undefined = priorityParam ? parseEnum(TASK_PRIORITIES, priorityParam) : undefined
  if (priorityParam && !priority) throw fail(400, "Invalid value for parameter 'priority'")

  // undefined = any assignee, null = unassigned, string = that user
  let assignee: string | null | undefined
  const assigneeParam = search.get('assigneeId')?.trim()
  if (assigneeParam) {
    if (assigneeParam.toLowerCase() === 'none') assignee = null
    else if (isUuid(assigneeParam)) assignee = assigneeParam
    else throw fail(400, MSG.badAssignee)
  }

  const page = Number(search.get('page') ?? 0)
  if (!Number.isInteger(page) || page < 0) throw fail(400, "Invalid value for parameter 'page'")
  const size = Number(search.get('size') ?? 20)
  if (!Number.isInteger(size) || size < 1 || size > 100) throw fail(400, "Invalid value for parameter 'size'")

  const sortParam = search.get('sort')?.trim() || 'createdAt,desc'
  const [field, direction = 'asc', ...rest] = sortParam.split(/\s*,\s*/)
  const dir = direction.toLowerCase()
  if (rest.length > 0 || (field !== 'createdAt' && field !== 'dueDate') || (dir !== 'asc' && dir !== 'desc')) {
    throw fail(400, MSG.badSort)
  }
  const compare = field === 'dueDate' ? byDueDate(dir) : byCreatedAt(dir)

  return { q, status, priority, assignee, page, size, compare }
}

// ---- Handlers: auth and users ----

const authHandlers = [
  http.get(url('/api/health'), route(() => json({ status: 'UP', timestamp: now() }))),

  http.post(
    url('/api/auth/register'),
    route(async ({ request }) => {
      countAuthAttempt()
      const body = await readBody(request)
      body.email = normalizeEmail(body.email)
      const v = new Validator()
      const name = v.requiredText(body, 'name', 100).trim()
      const email = v.requiredText(body, 'email', 254)
      v.email('email', email)
      const password = v.requiredText(body, 'password', 72, 8)
      v.check()
      if (db.users.some((u) => u.email === email)) throw fail(409, MSG.emailTaken)
      const user: UserRow = { id: crypto.randomUUID(), name, email, password, createdAt: now() }
      db.users.push(user)
      return json(toUser(user), { status: 201 })
    }),
  ),

  http.post(
    url('/api/auth/login'),
    route(async ({ request }) => {
      countAuthAttempt()
      const body = await readBody(request)
      body.email = normalizeEmail(body.email)
      const v = new Validator()
      const email = v.requiredText(body, 'email', Number.MAX_SAFE_INTEGER)
      const password = v.requiredText(body, 'password', Number.MAX_SAFE_INTEGER)
      v.check()
      const user = db.users.find((u) => u.email === email && u.password === password)
      if (!user) throw fail(401, MSG.invalidCredentials)
      return json({ accessToken: tokenFor(user.id), tokenType: 'Bearer', expiresIn: 3600, user: toUser(user) })
    }),
  ),

  http.get(
    url('/api/users/me'),
    route(({ request }) => json(toUser(currentUser(request)))),
  ),
]

// ---- Handlers: projects, members, dashboard ----

const projectHandlers = [
  http.get(
    url('/api/projects'),
    route(({ request }) => {
      const me = currentUser(request)
      const archivedParam = new URL(request.url).searchParams.get('archived')
      if (archivedParam !== null && archivedParam !== 'true' && archivedParam !== 'false') {
        throw fail(400, "Invalid value for parameter 'archived'")
      }
      const list: ProjectSummary[] = db.projects
        .filter((p) => isMember(p.id, me.id))
        .filter((p) => archivedParam === null || p.archived === (archivedParam === 'true'))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
        .map((p) => ({
          id: p.id,
          name: p.name,
          archived: p.archived,
          myRole: p.ownerId === me.id ? 'OWNER' : 'MEMBER',
          memberCount: db.members.filter((m) => m.projectId === p.id).length,
        }))
      return json(list)
    }),
  ),

  http.post(
    url('/api/projects'),
    route(async ({ request }) => {
      const me = currentUser(request)
      const body = await readBody(request)
      const v = new Validator()
      const name = v.requiredText(body, 'name', 100).trim()
      const description = v.optionalText(body, 'description', 2000)
      v.check()
      const project: ProjectRow = {
        id: crypto.randomUUID(),
        name,
        description: blankToNull(description),
        archived: false,
        ownerId: me.id,
        createdAt: now(),
        updatedAt: now(),
        version: 0,
      }
      db.projects.push(project)
      db.members.push({ projectId: project.id, userId: me.id, joinedAt: project.createdAt })
      return json(toProject(project, 'OWNER'), { status: 201, headers: { Location: `/api/projects/${project.id}` } })
    }),
  ),

  http.get(
    url('/api/projects/:projectId'),
    route((ctx) => {
      const access = requireMember(param(ctx, 'projectId'), currentUser(ctx.request).id)
      return json(toProject(access.project, access.role))
    }),
  ),

  http.patch(
    url('/api/projects/:projectId'),
    route(async (ctx) => {
      const me = currentUser(ctx.request)
      const body = await readBody(ctx.request)
      const v = new Validator()
      const name = v.optionalText(body, 'name', 100)
      v.notBlankIfPresent(body, 'name')
      const description = v.optionalText(body, 'description', 2000)
      const version = v.version(body)
      v.check()
      const access = requireOwner(requireNotArchived(requireMember(param(ctx, 'projectId'), me.id)))
      const { project } = access
      if (version !== project.version) throw fail(409, MSG.projectChanged)
      let changed = false
      if (typeof name === 'string' && name.trim() !== project.name) {
        project.name = name.trim()
        changed = true
      }
      if (typeof description === 'string' && blankToNull(description) !== project.description) {
        project.description = blankToNull(description)
        changed = true
      }
      if (changed) touch(project)
      return json(toProject(project, access.role))
    }),
  ),

  http.post(
    url('/api/projects/:projectId/archive'),
    route((ctx) => {
      const me = currentUser(ctx.request)
      const access = requireOwner(
        requireNotArchived(requireMember(param(ctx, 'projectId'), me.id), MSG.alreadyArchived),
      )
      access.project.archived = true
      touch(access.project)
      return json(toProject(access.project, access.role))
    }),
  ),

  // Restore (D-47): 404 not a member, then 409 not archived, then 403 not the owner.
  http.post(
    url('/api/projects/:projectId/unarchive'),
    route((ctx) => {
      const me = currentUser(ctx.request)
      const access = requireMember(param(ctx, 'projectId'), me.id)
      if (!access.project.archived) throw fail(409, MSG.notArchived)
      requireOwner(access)
      access.project.archived = false
      touch(access.project)
      return json(toProject(access.project, access.role))
    }),
  ),

  http.get(
    url('/api/projects/:projectId/dashboard'),
    route((ctx) => {
      const me = currentUser(ctx.request)
      const { project } = requireMember(param(ctx, 'projectId'), me.id)
      const tasks = db.tasks.filter((t) => t.projectId === project.id)
      const statusCounts = Object.fromEntries(
        TASK_STATUSES.map((status) => [status, tasks.filter((t) => t.status === status).length]),
      ) as Record<TaskStatus, number>
      const open = tasks.filter((t) => t.status !== 'DONE')
      const overdue = open
        .filter((t) => t.dueDate !== null && t.dueDate < todayUtc())
        .sort(byDueDate('asc'))
      const mine = open.filter((t) => t.assigneeId === me.id).sort(byDueDate('asc'))
      const body: DashboardResponse = {
        projectId: project.id,
        statusCounts,
        overdueCount: overdue.length,
        overdueTasks: overdue.slice(0, 50).map(toTask),
        myTaskCount: mine.length,
        myTasks: mine.slice(0, 50).map(toTask),
      }
      return json(body)
    }),
  ),

  http.get(
    url('/api/projects/:projectId/members'),
    route((ctx) => {
      const { project } = requireMember(param(ctx, 'projectId'), currentUser(ctx.request).id)
      const list: MemberResponse[] = db.members
        .filter((m) => m.projectId === project.id)
        .map((m) => {
          const user = userRow(m.userId)
          return {
            userId: user.id,
            name: user.name,
            email: user.email,
            owner: user.id === project.ownerId,
            joinedAt: m.joinedAt,
          }
        })
        .sort(
          (a, b) =>
            Number(b.owner) - Number(a.owner) ||
            a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) ||
            a.email.localeCompare(b.email),
        )
      return json(list)
    }),
  ),

  http.post(
    url('/api/projects/:projectId/members'),
    route(async (ctx) => {
      const me = currentUser(ctx.request)
      const body = await readBody(ctx.request)
      body.email = normalizeEmail(body.email)
      const v = new Validator()
      const email = v.requiredText(body, 'email', 254)
      v.email('email', email)
      v.check()
      const { project } = requireOwner(requireNotArchived(requireMember(param(ctx, 'projectId'), me.id)))
      const user = db.users.find((u) => u.email === email)
      if (!user) throw fail(404, MSG.noSuchUser)
      if (isMember(project.id, user.id)) throw fail(409, MSG.alreadyMember)
      const joinedAt = now()
      db.members.push({ projectId: project.id, userId: user.id, joinedAt })
      const response: MemberResponse = { userId: user.id, name: user.name, email: user.email, owner: false, joinedAt }
      return json(response, { status: 201 })
    }),
  ),

  http.delete(
    url('/api/projects/:projectId/members/:userId'),
    route((ctx) => {
      const me = currentUser(ctx.request)
      const { project } = requireOwner(requireNotArchived(requireMember(param(ctx, 'projectId'), me.id)))
      const userId = param(ctx, 'userId')
      if (userId === project.ownerId) throw fail(409, MSG.ownerCannotLeave)
      if (!isMember(project.id, userId)) throw fail(404, MSG.memberNotFound)
      // Their tasks become unassigned, and count as changed (like the backend's bulk update).
      for (const task of db.tasks) {
        if (task.projectId === project.id && task.assigneeId === userId) {
          task.assigneeId = null
          touch(task)
        }
      }
      db.members = db.members.filter((m) => !(m.projectId === project.id && m.userId === userId))
      return new HttpResponse(null, { status: 204 })
    }),
  ),
]

// ---- Handlers: tasks and comments ----

const taskHandlers = [
  http.get(
    url('/api/projects/:projectId/tasks'),
    route((ctx) => {
      const me = currentUser(ctx.request)
      const query = parseTaskQuery(new URL(ctx.request.url).searchParams)
      const { project } = requireMember(param(ctx, 'projectId'), me.id)
      const text = query.q.trim().toLowerCase()
      const matching = db.tasks
        .filter((t) => t.projectId === project.id)
        .filter((t) => !text || t.title.toLowerCase().includes(text))
        .filter((t) => !query.status || t.status === query.status)
        .filter((t) => !query.priority || t.priority === query.priority)
        .filter((t) => query.assignee === undefined || t.assigneeId === query.assignee)
        .sort(query.compare)
      const start = query.page * query.size
      const page: PageResponse<TaskResponse> = {
        content: matching.slice(start, start + query.size).map(toTask),
        page: query.page,
        size: query.size,
        totalElements: matching.length,
        totalPages: Math.ceil(matching.length / query.size),
      }
      return json(page)
    }),
  ),

  http.post(
    url('/api/projects/:projectId/tasks'),
    route(async (ctx) => {
      const me = currentUser(ctx.request)
      const body = await readBody(ctx.request)
      const v = new Validator()
      const title = v.requiredText(body, 'title', 200).trim()
      const description = v.optionalText(body, 'description', 5000)
      const priority = body.priority == null ? 'MEDIUM' : parseEnum(TASK_PRIORITIES, body.priority)
      const dueDate = parseDueDate(body.dueDate)
      if (!priority || dueDate === false) throw fail(400, MSG.malformedBody)
      v.check()
      const { project } = requireOwner(requireNotArchived(requireMember(param(ctx, 'projectId'), me.id)))
      const assigneeId = body.assigneeId == null ? null : requireAssigneeMember(project.id, body.assigneeId)
      const task: TaskRow = {
        id: crypto.randomUUID(),
        projectId: project.id,
        title,
        description: blankToNull(description),
        status: 'TODO',
        priority,
        dueDate,
        assigneeId,
        createdAt: now(),
        updatedAt: now(),
        version: 0,
      }
      db.tasks.push(task)
      return json(toTask(task), { status: 201, headers: { Location: `/api/tasks/${task.id}` } })
    }),
  ),

  http.get(
    url('/api/tasks/:taskId'),
    route((ctx) => json(toTask(loadTask(param(ctx, 'taskId'), currentUser(ctx.request).id).task))),
  ),

  http.patch(
    url('/api/tasks/:taskId'),
    route(async (ctx) => {
      const me = currentUser(ctx.request)
      const body = await readBody(ctx.request)
      const v = new Validator()
      v.optionalText(body, 'title', 200)
      v.notBlankIfPresent(body, 'title')
      v.optionalText(body, 'description', 5000)
      const version = v.version(body)
      v.check()
      const { task, access } = loadTask(param(ctx, 'taskId'), me.id)
      requireOwner(requireNotArchived(access))
      if (version !== task.version) throw fail(409, MSG.taskChanged)

      // A field left out stays; null clears description, assigneeId or dueDate.
      const next = { ...task }
      if ('title' in body) {
        if (body.title === null) throw fail(400, "title can't be null")
        next.title = String(body.title).trim()
      }
      if ('description' in body) next.description = blankToNull(body.description)
      if ('priority' in body) {
        if (body.priority === null) throw fail(400, "priority can't be null")
        const priority = parseEnum(TASK_PRIORITIES, body.priority)
        if (!priority) throw fail(400, MSG.malformedBody)
        next.priority = priority
      }
      if ('dueDate' in body) {
        const dueDate = parseDueDate(body.dueDate)
        if (dueDate === false) throw fail(400, MSG.malformedBody)
        next.dueDate = dueDate
      }
      if ('assigneeId' in body) {
        next.assigneeId = body.assigneeId === null ? null : requireAssigneeMember(task.projectId, body.assigneeId)
      }
      const fields = ['title', 'description', 'priority', 'dueDate', 'assigneeId'] as const
      if (fields.some((field) => next[field] !== task[field])) {
        Object.assign(task, next)
        touch(task)
      }
      return json(toTask(task))
    }),
  ),

  http.patch(
    url('/api/tasks/:taskId/status'),
    route(async (ctx) => {
      const me = currentUser(ctx.request)
      const body = await readBody(ctx.request)
      const v = new Validator()
      const version = v.version(body)
      if (body.status === undefined || body.status === null) v.add('status', 'must not be null')
      v.check()
      const status = parseEnum(TASK_STATUSES, body.status)
      if (!status) throw fail(400, MSG.malformedBody)
      const { task, access } = loadTask(param(ctx, 'taskId'), me.id)
      requireNotArchived(access)
      if (access.role !== 'OWNER' && task.assigneeId !== me.id) throw fail(403, MSG.ownerOrAssignee)
      if (version !== task.version) throw fail(409, MSG.taskChanged)
      if (task.status !== status) {
        task.status = status
        touch(task)
      }
      return json(toTask(task))
    }),
  ),

  http.delete(
    url('/api/tasks/:taskId'),
    route((ctx) => {
      const me = currentUser(ctx.request)
      const { task, access } = loadTask(param(ctx, 'taskId'), me.id)
      requireOwner(requireNotArchived(access))
      db.tasks = db.tasks.filter((t) => t.id !== task.id)
      db.comments = db.comments.filter((c) => c.taskId !== task.id)
      return new HttpResponse(null, { status: 204 })
    }),
  ),

  http.get(
    url('/api/tasks/:taskId/comments'),
    route((ctx) => {
      const { task } = loadTask(param(ctx, 'taskId'), currentUser(ctx.request).id)
      const list: CommentResponse[] = db.comments
        .filter((c) => c.taskId === task.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
        .map((c) => toComment(c))
      return json(list)
    }),
  ),

  http.post(
    url('/api/tasks/:taskId/comments'),
    route(async (ctx) => {
      const me = currentUser(ctx.request)
      const body = await readBody(ctx.request)
      if (typeof body.body === 'string') body.body = body.body.trim()
      const v = new Validator()
      const text = v.requiredText(body, 'body', 2000)
      v.check()
      const { task, access } = loadTask(param(ctx, 'taskId'), me.id)
      requireNotArchived(access)
      const comment: CommentRow = {
        id: crypto.randomUUID(),
        taskId: task.id,
        authorId: me.id,
        body: text,
        createdAt: now(),
        editedAt: null,
        version: 0,
      }
      db.comments.push(comment)
      return json(toComment(comment), { status: 201 })
    }),
  ),

  // Edit and delete your own comment (D-48): 404 task hidden or comment not on it, then 409
  // archived, then 403 not the author; editing also needs the current version.
  http.patch(
    url('/api/tasks/:taskId/comments/:commentId'),
    route(async (ctx) => {
      const me = currentUser(ctx.request)
      const body = await readBody(ctx.request)
      if (typeof body.body === 'string') body.body = body.body.trim()
      const v = new Validator()
      const text = v.requiredText(body, 'body', 2000)
      const version = v.version(body)
      v.check()
      const comment = ownComment(ctx, me.id)
      if (version !== comment.version) throw fail(409, MSG.commentChanged)
      comment.body = text
      comment.editedAt = now()
      comment.version++
      return json(toComment(comment))
    }),
  ),

  http.delete(
    url('/api/tasks/:taskId/comments/:commentId'),
    route((ctx) => {
      const comment = ownComment(ctx, currentUser(ctx.request).id)
      db.comments = db.comments.filter((c) => c.id !== comment.id)
      return new HttpResponse(null, { status: 204 })
    }),
  ),
]

function toComment(c: CommentRow): CommentResponse {
  return {
    id: c.id,
    body: c.body,
    author: toSummary(userRow(c.authorId)),
    createdAt: c.createdAt,
    editedAt: c.editedAt,
    version: c.version,
  }
}

function ownComment(ctx: Ctx, userId: string): CommentRow {
  const { task, access } = loadTask(param(ctx, 'taskId'), userId)
  const comment = db.comments.find((c) => c.id === param(ctx, 'commentId') && c.taskId === task.id)
  if (!comment) throw fail(404, MSG.commentNotFound)
  requireNotArchived(access)
  if (comment.authorId !== userId) throw fail(403, MSG.authorOnly)
  return comment
}

export const handlers = [...authHandlers, ...projectHandlers, ...taskHandlers]
