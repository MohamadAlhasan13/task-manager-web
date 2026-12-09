import { useEffect, useRef, useState, type FormEvent } from 'react'
import { isStaleVersionError } from '../../api/errors'
import { useCreateProject, useProject, useUpdateProject } from '../../api/hooks/projects'
import type { ProjectResponse } from '../../api/types'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { useToast } from '../../components/toast/useToast'
import { Button, Dialog, DialogFooter, Spinner, TextArea, TextField } from '../../components/ui'
import { focusFirstError, hasErrors, rules, serverFieldErrors, validate, type FieldErrors } from '../../forms/validation'

type Field = 'name' | 'description'

/** Same limits as the backend's CreateProjectRequest / UpdateProjectRequest. */
const schema = {
  name: [rules.required(), rules.maxLength(100)],
  description: [rules.maxLength(2000)],
}

export interface ProjectFormDialogProps {
  open: boolean
  onClose: () => void
  /** Edit this project; leave out to create a new one. */
  projectId?: string
}

/**
 * New / Edit project dialog (sketch 2). Editing loads the latest project and sends its `version`,
 * so if someone else changed it meanwhile the save is refused (409) and the user can reload.
 * One dialog stays open while its content goes from loading to the form.
 */
export function ProjectFormDialog({ open, onClose, projectId }: ProjectFormDialogProps) {
  const isEdit = projectId !== undefined
  const project = useProject(projectId ?? '', { enabled: open && isEdit })
  const create = useCreateProject()
  const update = useUpdateProject(projectId ?? '')
  const save = isEdit ? update : create

  function close() {
    create.reset()
    update.reset()
    onClose()
  }

  let content
  if (isEdit && project.isError && !project.data) {
    content = <ApiErrorBanner error={project.error} onRetry={() => void project.refetch()} />
  } else if (isEdit && !project.data) {
    content = <Spinner label="Loading project…" showLabel />
  } else {
    // A new version (after Reload) starts the form again from the latest values.
    content = (
      <ProjectForm
        key={project.data?.version ?? 'new'}
        project={isEdit ? project.data : undefined}
        save={(values, handlers) => {
          if (isEdit && project.data) {
            // description "" removes it (backend rule); version detects a conflicting change.
            update.mutate({ ...values, version: project.data.version }, handlers)
          } else {
            create.mutate({ name: values.name, ...(values.description ? { description: values.description } : {}) }, handlers)
          }
        }}
        pending={save.isPending}
        error={save.isError ? save.error : null}
        onCancel={close}
        onReload={() => {
          update.reset()
          void project.refetch()
        }}
      />
    )
  }

  return (
    <Dialog open={open} onClose={close} title={isEdit ? 'Edit project' : 'New project'} preventClose={save.isPending}>
      {content}
    </Dialog>
  )
}

interface SaveHandlers {
  onSuccess: (project: ProjectResponse) => void
  onError: (error: unknown) => void
}

interface ProjectFormProps {
  project?: ProjectResponse
  save: (values: { name: string; description: string }, handlers: SaveHandlers) => void
  pending: boolean
  error: unknown
  onCancel: () => void
  onReload: () => void
}

function ProjectForm({ project, save, pending, error, onCancel, onReload }: ProjectFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const toast = useToast()

  // The form can appear after a loading step (edit) or a Reload: start typing in Name either way.
  useEffect(() => {
    nameRef.current?.focus()
  }, [])
  const [values, setValues] = useState({ name: project?.name ?? '', description: project?.description ?? '' })
  const [errors, setErrors] = useState<FieldErrors<Field>>({})

  function change(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validate(values, schema)
    setErrors(found)
    if (hasErrors(found)) {
      focusFirstError(formRef.current, found)
      return
    }
    save(
      { name: values.name.trim(), description: values.description.trim() },
      {
        onSuccess: (saved) => {
          toast.show(project ? 'Project saved' : `Project “${saved.name}” created`)
          onCancel()
        },
        onError: (failure) => {
          const fieldErrors = serverFieldErrors(failure)
          setErrors(fieldErrors)
          focusFirstError(formRef.current, fieldErrors)
        },
      },
    )
  }

  const showBanner = error !== null && (isStaleVersionError(error) || !hasErrors(serverFieldErrors(error)))

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      {showBanner && <ApiErrorBanner error={error} onReload={onReload} />}
      <TextField
        ref={nameRef}
        label="Name"
        name="name"
        required
        maxLength={100}
        value={values.name}
        error={errors.name}
        onChange={(event) => change('name', event.target.value)}
      />
      <TextArea
        label="Description"
        name="description"
        hint="Optional, up to 2000 characters."
        maxLength={2000}
        value={values.description}
        error={errors.description}
        onChange={(event) => change('description', event.target.value)}
      />
      <DialogFooter>
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {project ? 'Save' : 'Create project'}
        </Button>
      </DialogFooter>
    </form>
  )
}
