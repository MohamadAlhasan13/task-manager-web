import { apiRequest, toQueryString } from './client'
import type {
  AddMemberRequest,
  CommentResponse,
  CreateCommentRequest,
  CreateProjectRequest,
  CreateTaskRequest,
  DashboardResponse,
  LoginRequest,
  LoginResponse,
  MemberResponse,
  PageResponse,
  ProjectResponse,
  ProjectSummary,
  RegisterRequest,
  TaskQuery,
  TaskResponse,
  UpdateCommentRequest,
  UpdateProjectRequest,
  UpdateTaskRequest,
  UpdateTaskStatusRequest,
  UserResponse,
} from './types'

/**
 * One function per backend endpoint (API outline section "Endpoints"). Screens call these through
 * TanStack Query; nothing else builds URLs. The same functions talk to the mock in development
 * and tests, and to Spring Boot in Phase 4.
 */
const id = encodeURIComponent

export const authApi = {
  register: (body: RegisterRequest) => apiRequest<UserResponse>('/api/auth/register', { method: 'POST', json: body }),
  login: (body: LoginRequest) => apiRequest<LoginResponse>('/api/auth/login', { method: 'POST', json: body }),
  me: () => apiRequest<UserResponse>('/api/users/me'),
}

export const projectsApi = {
  /** My projects. `archived` filters; leave it out for all. */
  list: (archived?: boolean) => apiRequest<ProjectSummary[]>(`/api/projects${toQueryString({ archived })}`),
  create: (body: CreateProjectRequest) => apiRequest<ProjectResponse>('/api/projects', { method: 'POST', json: body }),
  get: (projectId: string) => apiRequest<ProjectResponse>(`/api/projects/${id(projectId)}`),
  update: (projectId: string, body: UpdateProjectRequest) =>
    apiRequest<ProjectResponse>(`/api/projects/${id(projectId)}`, { method: 'PATCH', json: body }),
  archive: (projectId: string) =>
    apiRequest<ProjectResponse>(`/api/projects/${id(projectId)}/archive`, { method: 'POST' }),
  /** Restores an archived project so it can be changed again (owner only, D-47). */
  unarchive: (projectId: string) =>
    apiRequest<ProjectResponse>(`/api/projects/${id(projectId)}/unarchive`, { method: 'POST' }),
  dashboard: (projectId: string) => apiRequest<DashboardResponse>(`/api/projects/${id(projectId)}/dashboard`),
}

export const membersApi = {
  list: (projectId: string) => apiRequest<MemberResponse[]>(`/api/projects/${id(projectId)}/members`),
  add: (projectId: string, body: AddMemberRequest) =>
    apiRequest<MemberResponse>(`/api/projects/${id(projectId)}/members`, { method: 'POST', json: body }),
  remove: (projectId: string, userId: string) =>
    apiRequest<void>(`/api/projects/${id(projectId)}/members/${id(userId)}`, { method: 'DELETE' }),
}

export const tasksApi = {
  list: (projectId: string, query: TaskQuery = {}) =>
    apiRequest<PageResponse<TaskResponse>>(
      `/api/projects/${id(projectId)}/tasks${toQueryString({ ...query })}`,
    ),
  create: (projectId: string, body: CreateTaskRequest) =>
    apiRequest<TaskResponse>(`/api/projects/${id(projectId)}/tasks`, { method: 'POST', json: body }),
  get: (taskId: string) => apiRequest<TaskResponse>(`/api/tasks/${id(taskId)}`),
  update: (taskId: string, body: UpdateTaskRequest) =>
    apiRequest<TaskResponse>(`/api/tasks/${id(taskId)}`, { method: 'PATCH', json: body }),
  changeStatus: (taskId: string, body: UpdateTaskStatusRequest) =>
    apiRequest<TaskResponse>(`/api/tasks/${id(taskId)}/status`, { method: 'PATCH', json: body }),
  remove: (taskId: string) => apiRequest<void>(`/api/tasks/${id(taskId)}`, { method: 'DELETE' }),
}

export const commentsApi = {
  /** Oldest first. */
  list: (taskId: string) => apiRequest<CommentResponse[]>(`/api/tasks/${id(taskId)}/comments`),
  add: (taskId: string, body: CreateCommentRequest) =>
    apiRequest<CommentResponse>(`/api/tasks/${id(taskId)}/comments`, { method: 'POST', json: body }),
  /** The author only (D-48). */
  update: (taskId: string, commentId: string, body: UpdateCommentRequest) =>
    apiRequest<CommentResponse>(`/api/tasks/${id(taskId)}/comments/${id(commentId)}`, { method: 'PATCH', json: body }),
  /** The author only (D-48). */
  remove: (taskId: string, commentId: string) =>
    apiRequest<void>(`/api/tasks/${id(taskId)}/comments/${id(commentId)}`, { method: 'DELETE' }),
}
