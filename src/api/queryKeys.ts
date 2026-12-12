import type { TaskQuery } from './types'

/**
 * TanStack Query cache keys in one place, so a change can refresh exactly the lists it affects
 * (for example, changing a task's status refreshes that project's task list and dashboard).
 */
export const queryKeys = {
  me: ['me'] as const,
  projects: {
    all: ['projects'] as const,
    list: (archived?: boolean) => ['projects', 'list', { archived }] as const,
    detail: (projectId: string) => ['projects', projectId] as const,
    members: (projectId: string) => ['projects', projectId, 'members'] as const,
    dashboard: (projectId: string) => ['projects', projectId, 'dashboard'] as const,
    tasks: (projectId: string) => ['projects', projectId, 'tasks'] as const,
    taskList: (projectId: string, query: TaskQuery) => ['projects', projectId, 'tasks', query] as const,
  },
  tasks: {
    detail: (taskId: string) => ['tasks', taskId] as const,
    comments: (taskId: string) => ['tasks', taskId, 'comments'] as const,
  },
}
