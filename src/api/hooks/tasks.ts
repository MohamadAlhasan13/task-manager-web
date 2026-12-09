import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tasksApi } from '../endpoints'
import { queryKeys } from '../queryKeys'
import type { CreateTaskRequest, TaskQuery, TaskResponse, TaskStatus } from '../types'

/**
 * Data hooks for tasks. A task change refreshes the project's task lists and dashboard, and stores
 * the new task under its own key, so the list, the board and the task page always agree.
 */

/** One page of a project's tasks. While the next page loads, the previous one stays on screen. */
export function useTaskList(projectId: string, query: TaskQuery, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.projects.taskList(projectId, query),
    queryFn: () => tasksApi.list(projectId, query),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}

function useStoreTask() {
  const queryClient = useQueryClient()
  return (task: TaskResponse) => {
    queryClient.setQueryData(queryKeys.tasks.detail(task.id), task)
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.tasks(task.projectId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.projects.dashboard(task.projectId) }),
    ])
  }
}

export function useCreateTask(projectId: string) {
  const store = useStoreTask()
  return useMutation({
    mutationFn: (body: CreateTaskRequest) => tasksApi.create(projectId, body),
    onSuccess: store,
  })
}

export interface ChangeStatusInput {
  task: TaskResponse
  status: TaskStatus
}

export interface ChangeStatusCallbacks {
  onSaved?: (task: TaskResponse) => void
  onFailed?: (error: unknown) => void
}

/**
 * Owner or assignee only. Sends the task's `version`, so a change made meanwhile by someone else
 * fails with 409 instead of being overwritten; the latest data is then loaded.
 * The callbacks run even if the control unmounts (on the board the card moves to another column).
 */
export function useChangeTaskStatus({ onSaved, onFailed }: ChangeStatusCallbacks = {}) {
  const store = useStoreTask()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ task, status }: ChangeStatusInput) => tasksApi.changeStatus(task.id, { status, version: task.version }),
    onSuccess: async (saved) => {
      await store(saved)
      onSaved?.(saved)
    },
    onError: async (error, { task }) => {
      onFailed?.(error)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects.tasks(task.projectId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.tasks.detail(task.id) }),
      ])
    },
  })
}
