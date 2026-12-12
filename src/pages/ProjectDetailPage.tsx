import { useState } from 'react'
import { useParams } from 'react-router'
import { describeError } from '../api/errors'
import { useMembers, useProject, useUnarchiveProject } from '../api/hooks/projects'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { useToast } from '../components/toast/useToast'
import { Badge, Button, ButtonLink, EmptyState, PageHeader, Spinner } from '../components/ui'
import { MembersDialog } from '../features/projects/MembersDialog'
import { ProjectFormDialog } from '../features/projects/ProjectFormDialog'
import { ProjectTasks } from '../features/tasks/ProjectTasks'

/**
 * Screen 3: project header (name, owner, members, Members / Dashboard / Edit or Restore), then the tasks
 * with their filters, as a list or a board.
 */
export function ProjectDetailPage() {
  const { projectId = '' } = useParams()
  const project = useProject(projectId)
  const members = useMembers(projectId)
  const [open, setOpen] = useState<'members' | 'edit' | null>(null)
  const unarchive = useUnarchiveProject()
  const toast = useToast()

  /** Restoring takes nothing away, so it needs no confirmation. */
  function restore() {
    unarchive.mutate(projectId, {
      onSuccess: (restored) => toast.show(`Project “${restored.name}” restored`),
      onError: (error) => toast.show(describeError(error).message, 'danger'),
    })
  }

  if (project.isPending) return <Spinner label="Loading project…" showLabel />
  if (project.isError) {
    if (describeError(project.error).kind === 'notFound') {
      return (
        <EmptyState
          title="Project not found"
          message="It doesn’t exist, or you are not a member of it."
          action={<ButtonLink to="/projects">Back to projects</ButtonLink>}
        />
      )
    }
    return <ApiErrorBanner error={project.error} onRetry={() => void project.refetch()} />
  }

  const p = project.data
  const isOwner = p.myRole === 'OWNER'
  const memberNames = members.data?.map((m) => m.name).join(', ')

  return (
    <>
      <PageHeader
        back={{ to: '/projects', label: 'Projects' }}
        title={
          <>
            {p.name} {p.archived && <Badge tone="warning">Archived</Badge>}
          </>
        }
        description={
          <>
            Owner: {p.owner.name}
            {memberNames && <> · Members: {memberNames}</>}
            {p.description && (
              <>
                <br />
                {p.description}
              </>
            )}
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen('members')}>
              Members
            </Button>
            <ButtonLink to={`/projects/${p.id}/dashboard`}>Dashboard</ButtonLink>
            {isOwner && !p.archived && (
              <Button variant="secondary" onClick={() => setOpen('edit')}>
                Edit
              </Button>
            )}
            {isOwner && p.archived && (
              <Button variant="secondary" onClick={restore} loading={unarchive.isPending}>
                Restore
              </Button>
            )}
          </>
        }
      />

      {p.archived && (
        <p className="muted">
          This project is archived: you can read everything, but nothing can be changed
          {isOwner ? ' until you restore it.' : ' unless the owner restores it.'}
        </p>
      )}
      <ProjectTasks project={p} members={members.data} />

      <MembersDialog open={open === 'members'} onClose={() => setOpen(null)} project={p} />
      <ProjectFormDialog open={open === 'edit'} projectId={p.id} onClose={() => setOpen(null)} />
    </>
  )
}
