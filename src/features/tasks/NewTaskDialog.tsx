import { useId, useRef, useState, type FormEvent } from 'react'
import { useCreateTask } from '../../api/hooks/tasks'
import { TASK_PRIORITIES, type CreateTaskRequest, type MemberResponse, type TaskPriority } from '../../api/types'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { useToast } from '../../components/toast/useToast'
import { Button, Dialog, Select, TextArea, TextField } from '../../components/ui'
import { focusFirstError, hasErrors, rules, serverFieldErrors, validate, type FieldErrors } from '../../forms/validation'
import { PRIORITY_LABEL } from './taskLabels'

/** Same limits as the backend's CreateTaskRequest. */
const schema = {
  title: [rules.required(), rules.maxLength(200)],
  description: [rules.maxLength(5000)],
}

type Field = 'title' | 'description' | 'assigneeId' | 'priority' | 'dueDate'

const EMPTY = { title: '', description: '', assigneeId: '', priority: 'MEDIUM' as TaskPriority, dueDate: '' }

export interface NewTaskDialogProps {
  open: boolean
  onClose: () => void
  projectId: string
  /** The assignee choices: only project members can be assigned. */
  members: MemberResponse[]
}

/** "+ New task" (owner of an active project). Empty optional fields are left out of the request. */
export function NewTaskDialog({ open, onClose, projectId, members }: NewTaskDialogProps) {
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const create = useCreateTask(projectId)
  const toast = useToast()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<Field>>({})

  function close() {
    setValues(EMPTY)
    setErrors({})
    create.reset()
    onClose()
  }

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
    const body: CreateTaskRequest = {
      title: values.title.trim(),
      priority: values.priority,
      ...(values.description.trim() ? { description: values.description.trim() } : {}),
      ...(values.assigneeId ? { assigneeId: values.assigneeId } : {}),
      ...(values.dueDate ? { dueDate: values.dueDate } : {}),
    }
    create.mutate(body, {
      onSuccess: (task) => {
        toast.show(`Task “${task.title}” created`)
        close()
      },
      onError: (failure) => {
        const fieldErrors = serverFieldErrors(failure)
        setErrors(fieldErrors)
        focusFirstError(formRef.current, fieldErrors)
      },
    })
  }

  const showBanner = create.isError && !hasErrors(serverFieldErrors(create.error))

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New task"
      preventClose={create.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={create.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={create.isPending}>
            Create task
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} onSubmit={handleSubmit} noValidate>
        {showBanner && <ApiErrorBanner error={create.error} />}
        <TextField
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
          hint="Optional."
          value={values.dueDate}
          error={errors.dueDate}
          onChange={(event) => change('dueDate', event.target.value)}
        />
      </form>
    </Dialog>
  )
}
