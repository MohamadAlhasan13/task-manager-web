import { Link } from 'react-router'
import type { TaskResponse } from '../../api/types'
import { AssigneeName, DueDate, PriorityBadge } from './TaskBits'
import { TaskStatusControl } from './TaskStatusControl'
import styles from './TaskList.module.css'

export interface TaskListProps {
  tasks: TaskResponse[]
  canChangeStatus: (task: TaskResponse) => boolean
}

/**
 * Sketch 3's list view: a table on wide screens, one card per task on phones. The table roles are
 * set explicitly because some browsers drop them when CSS changes how a table is displayed.
 */
export function TaskList({ tasks, canChangeStatus }: TaskListProps) {
  return (
    <table className={styles.table} role="table">
      <caption className="visually-hidden">Tasks</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">Title</th>
          <th role="columnheader" scope="col">Status</th>
          <th role="columnheader" scope="col">Priority</th>
          <th role="columnheader" scope="col">Assignee</th>
          <th role="columnheader" scope="col">Due</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {tasks.map((task) => (
          <tr key={task.id} role="row" className={task.overdue ? styles.overdue : undefined}>
            <td role="cell" className={styles.title}>
              <Link to={`/tasks/${task.id}`}>{task.title}</Link>
            </td>
            <td role="cell" data-label="Status">
              <TaskStatusControl task={task} editable={canChangeStatus(task)} />
            </td>
            <td role="cell" data-label="Priority">
              <PriorityBadge task={task} />
            </td>
            <td role="cell" data-label="Assignee">
              <AssigneeName task={task} />
            </td>
            <td role="cell" data-label="Due">
              <DueDate task={task} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
