import type { ProjectResponse, TaskResponse } from '../../api/types'

/**
 * What the signed-in user may do with tasks, mirroring the API's rules so the screen only offers
 * what will work. The API still checks every request.
 */

/** Create, edit and delete tasks: the owner of an active project. */
export const canManageTasks = (project: ProjectResponse) => project.myRole === 'OWNER' && !project.archived

/** Change a task's status: the owner or the task's assignee, while the project is active. */
export function canChangeStatus(task: TaskResponse, project: ProjectResponse, myUserId: string | undefined): boolean {
  if (project.archived) return false
  return project.myRole === 'OWNER' || (myUserId !== undefined && task.assignee?.id === myUserId)
}
