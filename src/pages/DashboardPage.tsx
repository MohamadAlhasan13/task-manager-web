import { Link, useParams } from 'react-router'
import { describeError } from '../api/errors'
import { useDashboard, useProject } from '../api/hooks/projects'
import { TASK_STATUSES, type TaskResponse } from '../api/types'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { ButtonLink, Card, EmptyState, PageHeader, Spinner } from '../components/ui'
import { AssigneeName, DueDate, PriorityBadge } from '../features/tasks/TaskBits'
import { STATUS_LABEL } from '../features/tasks/taskLabels'
import styles from './DashboardPage.module.css'

/**
 * Screen 5: how the project stands. Task counts by status (each opens the filtered list), overdue
 * tasks and my open tasks; every task links to its page.
 */
export function DashboardPage() {
  const { projectId = '' } = useParams()
  const project = useProject(projectId)
  const dashboard = useDashboard(projectId)
  const projectUrl = `/projects/${projectId}`

  const failed = project.error ?? dashboard.error
  if (failed && describeError(failed).kind === 'notFound') {
    return (
      <EmptyState
        title="Project not found"
        message="It doesn’t exist, or you are not a member of it."
        action={<ButtonLink to="/projects">Back to projects</ButtonLink>}
      />
    )
  }

  const name = project.data?.name
  const d = dashboard.data
  const total = d ? TASK_STATUSES.reduce((sum, status) => sum + d.statusCounts[status], 0) : 0

  return (
    <>
      <PageHeader
        back={{ to: projectUrl, label: name ?? 'Project' }}
        title={name ? `${name} · Dashboard` : 'Dashboard'}
        description={d && (total === 0 ? 'No tasks yet.' : `${d.statusCounts.DONE} of ${total} tasks done.`)}
      />

      {dashboard.isPending && <Spinner label="Loading dashboard…" showLabel />}
      {dashboard.isError && <ApiErrorBanner error={dashboard.error} onRetry={() => void dashboard.refetch()} />}
      {d && (
        <>
          <ul className={styles.tiles} aria-label="Tasks by status">
            {TASK_STATUSES.map((status) => (
              <li key={status}>
                <Link className={styles.tile} to={`${projectUrl}?status=${status}`}>
                  <span className={styles.tileLabel}>{STATUS_LABEL[status]}</span>
                  <span className={styles.tileValue}>{d.statusCounts[status]}</span>
                  <span className={styles.tileHint}>Show these tasks</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className={styles.columns}>
            <TaskSection
              title={`Overdue (${d.overdueCount})`}
              tasks={d.overdueTasks}
              total={d.overdueCount}
              empty="Nothing overdue."
              note="Oldest due date first. Done tasks are never overdue."
            />
            <TaskSection
              title={`Assigned to me (${d.myTaskCount})`}
              tasks={d.myTasks}
              total={d.myTaskCount}
              empty="Nothing assigned to you."
              note="Not done yet, soonest due date first."
            />
          </div>
        </>
      )}
    </>
  )
}

interface TaskSectionProps {
  title: string
  tasks: TaskResponse[]
  /** The full count: the API sends at most 50 tasks per list. */
  total: number
  empty: string
  note: string
}

function TaskSection({ title, tasks, total, empty, note }: TaskSectionProps) {
  return (
    <Card title={title}>
      {tasks.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <>
          <p className={`muted ${styles.note}`}>{note}</p>
          <ul className={styles.tasks} aria-label={title.replace(/ \(\d+\)$/, '')}>
            {tasks.map((task) => (
              <li key={task.id} className={styles.task}>
                <Link className={styles.taskTitle} to={`/tasks/${task.id}`}>
                  {task.title}
                </Link>
                <span className={styles.taskMeta}>
                  <PriorityBadge task={task} />
                  <span>
                    <DueDate task={task} />
                  </span>
                  <span>
                    <AssigneeName task={task} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {total > tasks.length && (
            <p className="muted">
              Showing {tasks.length} of {total}.
            </p>
          )}
        </>
      )}
    </Card>
  )
}
