import type { TaskPriority, TaskSort, TaskStatus } from '../../api/types'
import type { Tone } from '../../components/ui'

/** Words shown for the API's enum values, the same on every screen. */
export const STATUS_LABEL: Record<TaskStatus, string> = { TODO: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done' }
export const STATUS_TONE: Record<TaskStatus, Tone> = { TODO: 'neutral', IN_PROGRESS: 'info', DONE: 'success' }

export const PRIORITY_LABEL: Record<TaskPriority, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' }
export const PRIORITY_TONE: Record<TaskPriority, Tone> = { LOW: 'neutral', MEDIUM: 'info', HIGH: 'warning' }

export const SORT_LABEL: Record<TaskSort, string> = {
  'createdAt,desc': 'Newest first',
  'createdAt,asc': 'Oldest first',
  'dueDate,asc': 'Due date, soonest first',
  'dueDate,desc': 'Due date, latest first',
}
