import { Link } from 'react-router'
import { useTaskList } from '../../api/hooks/tasks'
import { TASK_STATUSES, type TaskQuery, type TaskResponse, type TaskStatus } from '../../api/types'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { Spinner } from '../../components/ui'
import { AssigneeName, DueDate, PriorityBadge } from './TaskBits'
import { STATUS_LABEL } from './taskLabels'
import { TaskStatusControl } from './TaskStatusControl'
import styles from './TaskBoard.module.css'

/** The most tasks one column loads (the API's largest page). */
export const BOARD_COLUMN_LIMIT = 100

export interface TaskBoardProps {
  projectId: string
  /** The list's filters and sort, without status or paging: each column is one status. */
  query: TaskQuery
  canChangeStatus: (task: TaskResponse) => boolean
}

/**
 * Sketch 3's board view: one column per status, with the same filters as the list. Each column
 * asks the API for its own status, so the counts are right however many tasks there are.
 * Cards move between columns with their status dropdown (no drag and drop: it works the same
 * with a keyboard, a screen reader and a phone).
 */
export function TaskBoard({ projectId, query, canChangeStatus }: TaskBoardProps) {
  const statuses = query.status ? [query.status] : TASK_STATUSES
  return (
    <div className={styles.board} data-columns={statuses.length}>
      {statuses.map((status) => (
        <BoardColumn key={status} projectId={projectId} status={status} query={query} canChangeStatus={canChangeStatus} />
      ))}
    </div>
  )
}

function BoardColumn({ projectId, status, query, canChangeStatus }: TaskBoardProps & { status: TaskStatus }) {
  const tasks = useTaskList(projectId, { ...query, status, size: BOARD_COLUMN_LIMIT })
  const headingId = `board-${status}`
  const total = tasks.data?.totalElements

  return (
    <section className={styles.column} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        {STATUS_LABEL[status]} {total !== undefined && <span className={styles.count}>({total})</span>}
      </h2>
      {tasks.isPending && <Spinner label={`Loading ${STATUS_LABEL[status].toLowerCase()} tasks…`} />}
      {tasks.isError && <ApiErrorBanner error={tasks.error} onRetry={() => void tasks.refetch()} />}
      {tasks.data && tasks.data.content.length === 0 && <p className={`muted ${styles.empty}`}>No tasks</p>}
      {tasks.data && tasks.data.content.length > 0 && (
        <ul className={styles.cards} aria-labelledby={headingId}>
          {tasks.data.content.map((task) => (
            <li key={task.id} className={`${styles.card} ${task.overdue ? styles.overdue : ''}`}>
              <Link className={styles.title} to={`/tasks/${task.id}`}>
                {task.title}
              </Link>
              <div className={styles.meta}>
                <PriorityBadge task={task} />
                <span>
                  <AssigneeName task={task} />
                </span>
              </div>
              <div className={styles.meta}>
                <span>
                  <DueDate task={task} />
                </span>
                <TaskStatusControl task={task} editable={canChangeStatus(task)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {total !== undefined && total > BOARD_COLUMN_LIMIT && (
        <p className="muted">
          Showing the first {BOARD_COLUMN_LIMIT} of {total}. Use the filters or the list view to see the rest.
        </p>
      )}
    </section>
  )
}
