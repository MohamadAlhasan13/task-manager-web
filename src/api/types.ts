/**
 * The backend API contract (task-manager-api docs/design/05-api-outline.md), as TypeScript types.
 * IDs are UUID strings, timestamps ISO-8601 UTC strings, due dates "YYYY-MM-DD" strings.
 */

/** Error body returned by every API endpoint (matches the backend's ApiError record). */
export interface ApiErrorBody {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
  /** Only sent for 400 validation errors (field name -> message). */
  fieldErrors?: Record<string, string>
}

export interface HealthResponse {
  status: string
  timestamp: string
}

// ---- Enums ----

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export type ProjectRole = 'OWNER' | 'MEMBER'

// ---- Users and auth ----

export interface UserResponse {
  id: string
  name: string
  email: string
  createdAt: string
}

/** A user as shown inside other resources (project owner, task assignee, comment author). */
export interface UserSummary {
  id: string
  name: string
  email: string
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  tokenType: 'Bearer'
  /** Token lifetime in seconds. */
  expiresIn: number
  user: UserResponse
}

// ---- Projects and members ----

/** One entry of GET /api/projects. */
export interface ProjectSummary {
  id: string
  name: string
  archived: boolean
  myRole: ProjectRole
  memberCount: number
}

export interface ProjectResponse {
  id: string
  name: string
  description: string | null
  archived: boolean
  owner: UserSummary
  myRole: ProjectRole
  createdAt: string
  updatedAt: string
  /** Goes up on every change; send it back in PATCH to detect conflicts (D-43). */
  version: number
}

export interface CreateProjectRequest {
  name: string
  description?: string
}

/** PATCH: only the fields present change. description "" removes it. */
export interface UpdateProjectRequest {
  name?: string
  description?: string
  /** Required (backend D-44): the version from the last response, so a stale edit gets 409. */
  version: number
}

export interface MemberResponse {
  userId: string
  name: string
  email: string
  owner: boolean
  joinedAt: string
}

export interface AddMemberRequest {
  email: string
}

// ---- Tasks ----

export interface TaskResponse {
  id: string
  projectId: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  dueDate: string | null
  assignee: UserSummary | null
  /** Due before today (UTC) and not DONE. */
  overdue: boolean
  createdAt: string
  updatedAt: string
  version: number
}

export interface CreateTaskRequest {
  title: string
  description?: string
  assigneeId?: string
  /** Defaults to MEDIUM. */
  priority?: TaskPriority
  dueDate?: string
}

/**
 * PATCH /api/tasks/{id} (owner only). A field left out stays as it is; null clears description,
 * assigneeId or dueDate. title and priority can't be null.
 */
export interface UpdateTaskRequest {
  title?: string
  description?: string | null
  assigneeId?: string | null
  priority?: TaskPriority
  dueDate?: string | null
  /** Required (backend D-44): the version from the last response, so a stale edit gets 409. */
  version: number
}

export interface UpdateTaskStatusRequest {
  status: TaskStatus
  /** Required (backend D-44): the version from the last response, so a stale change gets 409. */
  version: number
}

export const TASK_SORTS = ['createdAt,desc', 'createdAt,asc', 'dueDate,asc', 'dueDate,desc'] as const
export type TaskSort = (typeof TASK_SORTS)[number]

/** Query of GET /api/projects/{id}/tasks. Filters are combined. */
export interface TaskQuery {
  /** Title contains this text (case-insensitive). */
  q?: string
  status?: TaskStatus
  priority?: TaskPriority
  /** A member's id, or "none" for unassigned tasks. */
  assigneeId?: string
  /** Zero-based. */
  page?: number
  /** 1-100, default 20. */
  size?: number
  sort?: TaskSort
}

export interface PageResponse<T> {
  content: T[]
  /** Zero-based. */
  page: number
  size: number
  totalElements: number
  totalPages: number
}

// ---- Comments and dashboard ----

export interface CommentResponse {
  id: string
  body: string
  author: UserSummary
  createdAt: string
  /** Null until the author edits the comment (D-48). */
  editedAt: string | null
  /** Optimistic-locking version: send it back when editing (D-43, D-44). */
  version: number
}

export interface CreateCommentRequest {
  body: string
}

/** `PATCH /api/tasks/{taskId}/comments/{commentId}`: only the author may (D-48). */
export interface UpdateCommentRequest {
  body: string
  version: number
}

export interface DashboardResponse {
  projectId: string
  /** Every status, 0 included. */
  statusCounts: Record<TaskStatus, number>
  /** Full total; overdueTasks holds at most 50. */
  overdueCount: number
  /** Oldest due date first. */
  overdueTasks: TaskResponse[]
  myTaskCount: number
  /** Assigned to me and not DONE, soonest due date first, no due date last. */
  myTasks: TaskResponse[]
}
