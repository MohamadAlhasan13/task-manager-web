import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { describeError } from '../api/errors'
import { useMe } from '../api/hooks/me'
import { useMembers, useProject } from '../api/hooks/projects'
import { useDeleteTask, useTask } from '../api/hooks/tasks'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { useToast } from '../components/toast/useToast'
import { Button, ButtonLink, Card, ConfirmDialog, EmptyState, PageHeader, Spinner } from '../components/ui'
import { canChangeStatus, canManageTasks } from '../features/tasks/permissions'
import { AssigneeName, DueDate, PriorityBadge } from '../features/tasks/TaskBits'
import { TaskComments } from '../features/tasks/TaskComments'
import { TaskFormDialog } from '../features/tasks/TaskFormDialog'
import { TaskStatusControl } from '../features/tasks/TaskStatusControl'
import { formatDateTime } from '../utils/format'
import styles from './TaskDetailPage.module.css'

/**
 * Screen 4: one task with its details, Edit and Delete for the owner of an active project, the
 * status control for the owner and the assignee, and the comments.
 */
export function TaskDetailPage() {
  const { taskId = '' } = useParams()
  const task = useTask(taskId)
  const projectId = task.data?.projectId ?? ''
  const project = useProject(projectId, { enabled: Boolean(projectId) })
  const members = useMembers(projectId, { enabled: Boolean(projectId) })
  const me = useMe()
  const remove = useDeleteTask()
  const toast = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null)

  if (task.isPending) return <Spinner label="Loading task…" showLabel />
  if (task.isError) {
    if (describeError(task.error).kind === 'notFound') {
      return (
        <EmptyState
          title="Task not found"
          message="It may have been deleted, or you are not a member of its project."
          action={<ButtonLink to="/projects">Back to projects</ButtonLink>}
        />
      )
    }
    return <ApiErrorBanner error={task.error} onRetry={() => void task.refetch()} />
  }

  const t = task.data
  const p = project.data
  const canManage = p ? canManageTasks(p) : false
  const projectUrl = `/projects/${t.projectId}`

  function confirmDelete() {
    remove.mutate(t, {
      onSuccess: () => {
        toast.show(`Task “${t.title}” deleted`)
        navigate(projectUrl, { replace: true })
      },
      onError: (error) => {
        toast.show(describeError(error).message, 'danger')
        setOpen(null)
      },
    })
  }

  return (
    <>
      <PageHeader
        back={{ to: projectUrl, label: p?.name ?? 'Project' }}
        title={t.title}
        actions={
          canManage && (
            <>
              <Button variant="secondary" onClick={() => setOpen('edit')}>
                Edit
              </Button>
              <Button variant="danger" onClick={() => setOpen('delete')}>
                Delete
              </Button>
            </>
          )
        }
      />
      {p?.archived && (
        <p className="muted">This project is archived: you can read this task, but it can’t be changed.</p>
      )}

      <div className={styles.layout}>
        <Card title="Details">
          <dl className={styles.details}>
            <div>
              <dt>Status</dt>
              <dd>{p ? <TaskStatusControl task={t} editable={canChangeStatus(t, p, me.data?.id)} /> : <Spinner label="Loading…" />}</dd>
            </div>
            <div>
              <dt>Priority</dt>
              <dd>
                <PriorityBadge task={t} />
              </dd>
            </div>
            <div>
              <dt>Assignee</dt>
              <dd>
                <AssigneeName task={t} />
              </dd>
            </div>
            <div>
              <dt>Due date</dt>
              <dd>
                <DueDate task={t} />
              </dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>
                <time dateTime={t.createdAt}>{formatDateTime(t.createdAt)}</time>
              </dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>
                <time dateTime={t.updatedAt}>{formatDateTime(t.updatedAt)}</time>
              </dd>
            </div>
          </dl>
          <h3 className={styles.subheading}>Description</h3>
          {t.description ? <p className={styles.description}>{t.description}</p> : <p className="muted">No description.</p>}
        </Card>

        <TaskComments taskId={t.id} canComment={p ? !p.archived : false} myId={me.data?.id} />
      </div>

      {canManage && (
        <>
          <TaskFormDialog
            open={open === 'edit'}
            onClose={() => setOpen(null)}
            projectId={t.projectId}
            members={members.data ?? []}
            task={t}
            onReload={() => void task.refetch()}
          />
          <ConfirmDialog
            open={open === 'delete'}
            title="Delete task?"
            message={`Delete “${t.title}”? Its comments are deleted too. This can’t be undone.`}
            confirmLabel="Delete task"
            tone="danger"
            busy={remove.isPending}
            onConfirm={confirmDelete}
            onCancel={() => setOpen(null)}
          />
        </>
      )}
    </>
  )
}
