import { useEffect, useRef, useState, type FormEvent } from 'react'
import { isStaleVersionError } from '../../api/errors'
import { useCreateTask, useUpdateTask } from '../../api/hooks/tasks'
import { TASK_PRIORITIES, type MemberResponse, type TaskPriority, type TaskResponse } from '../../api/types'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { useToast } from '../../components/toast/useToast'
import { Button, Dialog, DialogFooter, Select, TextArea, TextField } from '../../components/ui'
import { focusFirstError, hasErrors, rules, serverFieldErrors, validate, type FieldErrors } from '../../forms/validation'
import { PRIORITY_LABEL } from './taskLabels'

/** Same limits as the backend's CreateTaskRequest / UpdateTaskRequest. */
const schema = {
  title: [rules.required(), rules.maxLength(200)],
  description: [rules.maxLength(5000)],
}

type Field = 'title' | 'description' | 'assigneeId' | 'priority' | 'dueDate'
type Values = Record<Field, string>

const valuesOf = (task?: TaskResponse): Values => ({
  title: task?.title ?? '',
  description: task?.description ?? '',
  assigneeId: task?.assignee?.id ?? '',
  priority: task?.priority ?? 'MEDIUM',
  dueDate: task?.dueDate ?? '',
})

export interface TaskFormDialogProps {
  open: boolean
  onClose: () => void
  projectId: string
  /** The assignee choices: only project members can be assigned. */
  members: MemberResponse[]
  /** Edit this task; leave out to create a new one. */
  task?: TaskResponse
  /** Edit only: load the latest task after a "changed by someone else" (409). */
  onReload?: () => void
}

/**
 * "New task" and "Edit task" (sketches 3 and 4): one form, so both look and validate the same.
 * Editing sends the task's `version`; if someone else changed it meanwhile the save is refused
 * and Reload brings in their values (the form restarts from the new version).
 */
export function TaskFormDialog({ open, onClose, projectId, members, task, onReload }: TaskFormDialogProps) {
  const create = useCreateTask(projectId)
  const update = useUpdateTask(task?.id ?? '')
  const save = task ? update : create
  const toast = useToast()

  function close() {
    create.reset()
    update.reset()
    onClose()
  }

  function submit(values: Values, onFieldErrors: (errors: FieldErrors<Field>) => void) {
    const handlers = {
      onSuccess: (saved: TaskResponse) => {
        toast.show(task ? 'Task saved' : `Task “${saved.title}” created`)
        close()
      },
      onError: (failure: unknown) => onFieldErrors(serverFieldErrors(failure)),
    }
    const title = values.title.trim()
    const description = values.description.trim()
    const priority = values.priority as TaskPriority
    if (task) {
      // Every field is sent: an empty one clears it (null), as the API's PATCH rules say.
      update.mutate(
        {
          title,
          description: description || null,
          assigneeId: values.assigneeId || null,
          priority,
          dueDate: values.dueDate || null,
          version: task.version,
        },
        handlers,
      )
    } else {
      create.mutate(
        {
          title,
          priority,
          ...(description ? { description } : {}),
          ...(values.assigneeId ? { assigneeId: values.assigneeId } : {}),
          ...(values.dueDate ? { dueDate: values.dueDate } : {}),
        },
        handlers,
      )
    }
  }

  return (
    <Dialog open={open} onClose={close} title={task ? 'Edit task' : 'New task'} preventClose={save.isPending}>
      <TaskForm
        // After Reload the task has a new version: start again from its values.
        key={task?.version ?? 'new'}
        initial={valuesOf(task)}
        members={members}
        submitLabel={task ? 'Save' : 'Create task'}
        pending={save.isPending}
        error={save.isError ? save.error : null}
        onSubmit={submit}
        onCancel={close}
        onReload={() => {
          update.reset()
          onReload?.()
        }}
      />
    </Dialog>
  )
}

interface TaskFormProps {
  initial: Values
  members: MemberResponse[]
  submitLabel: string
  pending: boolean
  error: unknown
  onSubmit: (values: Values, onFieldErrors: (errors: FieldErrors<Field>) => void) => void
  onCancel: () => void
  onReload: () => void
}

function TaskForm({ initial, members, submitLabel, pending, error, onSubmit, onCancel, onReload }: TaskFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<FieldErrors<Field>>({})

  // Also after a Reload, which mounts a fresh form.
  useEffect(() => {
    titleRef.current?.focus()
  }, [])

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
    onSubmit(values, (fieldErrors) => {
      setErrors(fieldErrors)
      focusFirstError(formRef.current, fieldErrors)
    })
  }

  const showBanner = error !== null && (isStaleVersionError(error) || !hasErrors(serverFieldErrors(error)))

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      {showBanner && <ApiErrorBanner error={error} onReload={onReload} />}
      <TextField
        ref={titleRef}
        label="Title"
        name="title"
        required
        maxLength={200}
        value={values.title}
        error={errors.title}
        onChange={(event) => change('title', event.target.value)}
      />
      <TextArea
        label="Description"
        name="description"
        hint="Optional."
        maxLength={5000}
        value={values.description}
        error={errors.description}
        onChange={(event) => change('description', event.target.value)}
      />
      <Select
        label="Assignee"
        name="assigneeId"
        placeholder="Unassigned"
        hint="Only project members can be assigned."
        options={members.map((member) => ({ value: member.userId, label: member.name }))}
        value={values.assigneeId}
        error={errors.assigneeId}
        onChange={(event) => change('assigneeId', event.target.value)}
      />
      <Select
        label="Priority"
        name="priority"
        options={TASK_PRIORITIES.map((value) => ({ value, label: PRIORITY_LABEL[value] }))}
        value={values.priority}
        error={errors.priority}
        onChange={(event) => change('priority', event.target.value)}
      />
      <TextField
        label="Due date"
        name="dueDate"
        type="date"
        hint="Optional. Leave empty for no due date."
        value={values.dueDate}
        error={errors.dueDate}
        onChange={(event) => change('dueDate', event.target.value)}
      />
      <DialogFooter>
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
