import { describeError } from '../../api/errors'
import { useChangeTaskStatus } from '../../api/hooks/tasks'
import { TASK_STATUSES, type TaskResponse, type TaskStatus } from '../../api/types'
import { useToast } from '../../components/toast/useToast'
import { Badge } from '../../components/ui'
import { STATUS_LABEL, STATUS_TONE } from './taskLabels'
import styles from './TaskStatusControl.module.css'

export interface TaskStatusControlProps {
  task: TaskResponse
  /** From canChangeStatus; otherwise the status is shown as plain text (sketch 3). */
  editable: boolean
}

/**
 * Status dropdown for the list, board and task page. Sends the task's version; if someone else
 * changed the task meanwhile, the latest data is loaded and the user is told why.
 */
export function TaskStatusControl({ task, editable }: TaskStatusControlProps) {
  const toast = useToast()
  const change = useChangeTaskStatus({
    onSaved: (saved) => toast.show(`“${saved.title}” is now ${STATUS_LABEL[saved.status].toLowerCase()}`),
    onFailed: (error) => {
      const info = describeError(error)
      if (info.kind === 'staleVersion') toast.show('Someone else changed this task. The latest version is now shown.', 'info')
      else toast.show(info.message, 'danger')
    },
  })

  if (!editable) return <Badge tone={STATUS_TONE[task.status]}>{STATUS_LABEL[task.status]}</Badge>

  // While saving, show the chosen status instead of jumping back to the old one.
  const shown = change.isPending ? change.variables.status : task.status

  return (
    <select
      className={`${styles.select} ${styles[task.status]}`}
      aria-label={`Status of ${task.title}`}
      value={shown}
      disabled={change.isPending}
      onChange={(event) => change.mutate({ task, status: event.target.value as TaskStatus })}
    >
      {TASK_STATUSES.map((status) => (
        <option key={status} value={status}>
          {STATUS_LABEL[status]}
        </option>
      ))}
    </select>
  )
}
