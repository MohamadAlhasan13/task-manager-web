import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { describeError } from '../api/errors'
import { useArchiveProject, useProjects, useUnarchiveProject } from '../api/hooks/projects'
import type { ProjectSummary } from '../api/types'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { useToast } from '../components/toast/useToast'
import { Badge, Button, ButtonLink, Card, Checkbox, ConfirmDialog, EmptyState, PageHeader, Spinner } from '../components/ui'
import { ProjectFormDialog } from '../features/projects/ProjectFormDialog'
import styles from './ProjectsPage.module.css'

type DialogState = { kind: 'create' } | { kind: 'edit'; projectId: string } | { kind: 'archive'; project: ProjectSummary } | null

/**
 * Screen 2: my projects as cards. Edit and Archive are shown only to the owner of an active project,
 * Restore only to the owner of an archived one (the API enforces the same rules). "Show archived" is
 * kept in the URL so it survives Back.
 */
export function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const showArchived = searchParams.get('archived') === 'show'
  const projects = useProjects(showArchived)
  const archive = useArchiveProject()
  const unarchive = useUnarchiveProject()
  const toast = useToast()
  const [dialog, setDialog] = useState<DialogState>(null)

  function toggleArchived(checked: boolean) {
    setSearchParams(
      (params) => {
        if (checked) params.set('archived', 'show')
        else params.delete('archived')
        return params
      },
      { replace: true },
    )
  }

  function confirmArchive(project: ProjectSummary) {
    archive.mutate(project.id, {
      onSuccess: () => {
        toast.show(`Project “${project.name}” archived`)
        setDialog(null)
      },
      onError: (error) => {
        toast.show(describeError(error).message, 'danger')
        setDialog(null)
      },
    })
  }

  /** Restoring takes nothing away, so it needs no confirmation. */
  function restore(project: ProjectSummary) {
    unarchive.mutate(project.id, {
      onSuccess: () => toast.show(`Project “${project.name}” restored`),
      onError: (error) => toast.show(describeError(error).message, 'danger'),
    })
  }

  const newProjectButton = <Button onClick={() => setDialog({ kind: 'create' })}>New project</Button>

  return (
    <>
      <PageHeader
        title="My projects"
        actions={
          <>
            <Checkbox
              label="Show archived"
              checked={showArchived}
              onChange={(event) => toggleArchived(event.target.checked)}
            />
            {newProjectButton}
          </>
        }
      />

      {projects.isPending && <Spinner label="Loading projects…" showLabel />}
      {projects.isError && <ApiErrorBanner error={projects.error} onRetry={() => void projects.refetch()} />}
      {projects.data?.length === 0 && (
        <EmptyState
          title={showArchived ? 'No projects' : 'No active projects'}
          message="Create a project to start organising tasks, or ask a project owner to add you."
          action={newProjectButton}
        />
      )}
      {projects.data && projects.data.length > 0 && (
        <ul className={styles.grid} aria-label="Projects">
          {projects.data.map((project) => (
            <li key={project.id}>
              <ProjectCard
                project={project}
                onEdit={() => setDialog({ kind: 'edit', projectId: project.id })}
                onArchive={() => setDialog({ kind: 'archive', project })}
                onRestore={() => restore(project)}
                restoring={unarchive.isPending && unarchive.variables === project.id}
              />
            </li>
          ))}
        </ul>
      )}

      <ProjectFormDialog
        open={dialog?.kind === 'create' || dialog?.kind === 'edit'}
        projectId={dialog?.kind === 'edit' ? dialog.projectId : undefined}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog?.kind === 'archive'}
        title="Archive project?"
        message={
          dialog?.kind === 'archive'
            ? `Archive “${dialog.project.name}”? Members can still open it and read its tasks, but nobody can change it until you restore it.`
            : ''
        }
        confirmLabel="Archive project"
        busy={archive.isPending}
        onConfirm={() => dialog?.kind === 'archive' && confirmArchive(dialog.project)}
        onCancel={() => setDialog(null)}
      />
    </>
  )
}

interface ProjectCardProps {
  project: ProjectSummary
  onEdit: () => void
  onArchive: () => void
  onRestore: () => void
  restoring: boolean
}

function ProjectCard({ project, onEdit, onArchive, onRestore, restoring }: ProjectCardProps) {
  const isOwner = project.myRole === 'OWNER'
  const canChange = isOwner && !project.archived
  const members = `${project.memberCount} ${project.memberCount === 1 ? 'member' : 'members'}`

  return (
    <Card as="article" className={styles.card} title={<Link to={`/projects/${project.id}`}>{project.name}</Link>}>
      <p className={styles.meta}>
        <Badge tone={project.myRole === 'OWNER' ? 'info' : 'neutral'}>{project.myRole === 'OWNER' ? 'Owner' : 'Member'}</Badge>
        {project.archived && <Badge tone="warning">Archived</Badge>}
        <span>{members}</span>
      </p>
      <div className={styles.actions}>
        <ButtonLink to={`/projects/${project.id}`} size="sm" aria-label={`Open ${project.name}`}>
          Open
        </ButtonLink>
        {canChange && (
          <>
            <Button variant="secondary" size="sm" onClick={onEdit} aria-label={`Edit ${project.name}`}>
              Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={onArchive} aria-label={`Archive ${project.name}`}>
              Archive
            </Button>
          </>
        )}
        {isOwner && project.archived && (
          <Button variant="secondary" size="sm" onClick={onRestore} loading={restoring} aria-label={`Restore ${project.name}`}>
            Restore
          </Button>
        )}
      </div>
    </Card>
  )
}
