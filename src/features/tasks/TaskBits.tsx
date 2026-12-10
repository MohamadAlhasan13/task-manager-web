import type { TaskResponse } from '../../api/types'
import { Badge } from '../../components/ui'
import { formatDate } from '../../utils/format'
import { PRIORITY_LABEL, PRIORITY_TONE } from './taskLabels'

/** Small pieces of a task shown the same way in the list, the board and the task page. */

export function PriorityBadge({ task }: { task: TaskResponse }) {
  return <Badge tone={PRIORITY_TONE[task.priority]}>{PRIORITY_LABEL[task.priority]}</Badge>
}

export function AssigneeName({ task }: { task: TaskResponse }) {
  return task.assignee ? <>{task.assignee.name}</> : <span className="muted">Unassigned</span>
}

/** The due date, with an "Overdue" badge in words (not only colour) when it has passed. */
export function DueDate({ task }: { task: TaskResponse }) {
  if (!task.dueDate) return <span className="muted">No due date</span>
  return (
    <>
      <time dateTime={task.dueDate}>{formatDate(task.dueDate)}</time>
      {task.overdue && (
        <>
          {' '}
          <Badge tone="danger">Overdue</Badge>
        </>
      )}
    </>
  )
}
