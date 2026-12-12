import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { commentsApi, tasksApi } from '../endpoints'
import { queryKeys } from '../queryKeys'
import type {
  CommentResponse,
  CreateTaskRequest,
  TaskQuery,
  TaskResponse,
  TaskStatus,
  UpdateCommentRequest,
  UpdateTaskRequest,
} from '../types'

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

export function useTask(taskId: string) {
  return useQuery({ queryKey: queryKeys.tasks.detail(taskId), queryFn: () => tasksApi.get(taskId) })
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

/** Owner only. Send `version` from the loaded task: a newer change by someone else then fails with 409. */
export function useUpdateTask(taskId: string) {
  const store = useStoreTask()
  return useMutation({ mutationFn: (body: UpdateTaskRequest) => tasksApi.update(taskId, body), onSuccess: store })
}

/** Owner only. The task and its comments are gone: drop them from the cache instead of refetching a 404. */
export function useDeleteTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (task: TaskResponse) => tasksApi.remove(task.id),
    onSuccess: (_result, task) => {
      queryClient.removeQueries({ queryKey: queryKeys.tasks.detail(task.id) })
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects.tasks(task.projectId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.projects.dashboard(task.projectId) }),
      ])
    },
  })
}

export function useComments(taskId: string) {
  return useQuery({ queryKey: queryKeys.tasks.comments(taskId), queryFn: () => commentsApi.list(taskId) })
}

/** Any member of an active project. The new comment is added to the list at once (oldest first). */
export function useAddComment(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => commentsApi.add(taskId, { body }),
    onSuccess: (comment) => {
      queryClient.setQueryData(queryKeys.tasks.comments(taskId), (list: CommentResponse[] | undefined) =>
        list ? [...list, comment] : list,
      )
      // Also picks up comments others wrote meanwhile; no need to wait for it.
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.comments(taskId) })
    },
  })
}

/** The author edits a comment; send the `version` it was loaded with (409 if it changed since). */
export function useEditComment(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ commentId, ...body }: UpdateCommentRequest & { commentId: string }) =>
      commentsApi.update(taskId, commentId, body),
    onSuccess: (edited) => {
      queryClient.setQueryData(queryKeys.tasks.comments(taskId), (list: CommentResponse[] | undefined) =>
        list?.map((comment) => (comment.id === edited.id ? edited : comment)),
      )
    },
  })
}

/** The author deletes a comment. It leaves the list at once; the list is then reloaded. */
export function useDeleteComment(taskId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (commentId: string) => commentsApi.remove(taskId, commentId),
    onSuccess: (_nothing, commentId) => {
      queryClient.setQueryData(queryKeys.tasks.comments(taskId), (list: CommentResponse[] | undefined) =>
        list?.filter((comment) => comment.id !== commentId),
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.comments(taskId) })
    },
  })
}
