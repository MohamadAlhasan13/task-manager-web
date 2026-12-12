import { useEffect, useState } from 'react'
import { useMe } from '../../api/hooks/me'
import { useTaskList } from '../../api/hooks/tasks'
import type { MemberResponse, ProjectResponse, TaskResponse } from '../../api/types'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { Button, EmptyState, Pagination, Spinner } from '../../components/ui'
import { TaskBoard } from './TaskBoard'
import { TaskFormDialog } from './TaskFormDialog'
import { TaskList } from './TaskList'
import { canChangeStatus, canManageTasks } from './permissions'
import { TaskToolbar } from './TaskToolbar'
import { filterQuery, hasActiveFilters, TASK_PAGE_SIZE, useTaskFilters } from './useTaskFilters'
import styles from './ProjectTasks.module.css'

export interface ProjectTasksProps {
  project: ProjectResponse
  members: MemberResponse[] | undefined
}

/** The tasks part of the project page (sketch 3): filter bar, then the list or the board. */
export function ProjectTasks({ project, members }: ProjectTasksProps) {
  const { filters, update, setPage, clear } = useTaskFilters()
  const me = useMe()
  const [creating, setCreating] = useState(false)
  const query = filterQuery(filters)
  const isList = filters.view === 'list'
  const list = useTaskList(project.id, { ...query, page: filters.page, size: TASK_PAGE_SIZE }, { enabled: isList })
  const canCreate = canManageTasks(project)
  const canChange = (task: TaskResponse) => canChangeStatus(task, project, me.data?.id)

  const newTaskButton = canCreate && <Button onClick={() => setCreating(true)}>New task</Button>
  const filtered = hasActiveFilters(filters)

  // A page past the end (an old link, or tasks were deleted): go to the last page there is.
  const lastPage = list.data && !list.isPlaceholderData ? Math.max(0, list.data.totalPages - 1) : undefined
  useEffect(() => {
    if (isList && lastPage !== undefined && filters.page > lastPage) setPage(lastPage, { replace: true })
  }, [isList, lastPage, filters.page, setPage])

  return (
    <section aria-labelledby="tasks-heading" className={styles.section}>
      <h2 id="tasks-heading" className="visually-hidden">
        Tasks
      </h2>
      <TaskToolbar filters={filters} members={members} onChange={update} onClear={clear} actions={newTaskButton} />

      {!isList && <TaskBoard projectId={project.id} query={query} canChangeStatus={canChange} />}

      {isList && list.isPending && <Spinner label="Loading tasks…" showLabel />}
      {isList && list.isError && <ApiErrorBanner error={list.error} onRetry={() => void list.refetch()} />}
      {isList && list.data?.totalElements === 0 &&
        (filtered ? (
          <EmptyState
            title="No tasks match these filters"
            message="Try other filters, or clear them to see every task."
            action={
              <Button variant="secondary" onClick={clear}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No tasks yet"
            message={canCreate ? 'Create the first task for this project.' : 'The project owner hasn’t added any tasks yet.'}
            action={newTaskButton || undefined}
          />
        ))}
      {isList && list.data && list.data.totalElements > 0 && (
        <div aria-busy={list.isPlaceholderData} className={list.isPlaceholderData ? styles.loading : undefined}>
          <TaskList tasks={list.data.content} canChangeStatus={canChange} />
          <Pagination
            page={list.data.page}
            totalPages={list.data.totalPages}
            totalElements={list.data.totalElements}
            itemLabel={list.data.totalElements === 1 ? 'task' : 'tasks'}
            onPageChange={(page) => setPage(page)}
          />
        </div>
      )}

      {canCreate && (
        <TaskFormDialog open={creating} onClose={() => setCreating(false)} projectId={project.id} members={members ?? []} />
      )}
    </section>
  )
}
