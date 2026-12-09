import { useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { useAddMember, useMembers, useRemoveMember } from '../../api/hooks/projects'
import type { MemberResponse, ProjectResponse } from '../../api/types'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { useToast } from '../../components/toast/useToast'
import { Badge, Button, Dialog, Spinner, TextField } from '../../components/ui'
import { rules, serverFieldErrors, validate } from '../../forms/validation'
import styles from './MembersDialog.module.css'

export interface MembersDialogProps {
  open: boolean
  onClose: () => void
  project: ProjectResponse
}

/** 404 "No user with this email" and 409 "already a member" belong under the email field. */
function emailErrorFrom(error: unknown): string | undefined {
  if (error instanceof ApiError && (error.status === 404 || error.status === 409) && error.body?.message) {
    return error.body.message
  }
  return serverFieldErrors(error).email
}

/**
 * Members panel (sketch 3, [Members]). Everyone sees the list; the owner of an active project can
 * add an existing user by email and remove members. Removing asks first, inside the same dialog.
 */
export function MembersDialog({ open, onClose, project }: MembersDialogProps) {
  const members = useMembers(project.id, { enabled: open })
  const [removing, setRemoving] = useState<MemberResponse | null>(null)
  const canManage = project.myRole === 'OWNER' && !project.archived

  function close() {
    setRemoving(null)
    onClose()
  }

  if (removing) {
    return <RemoveStep project={project} member={removing} onDone={() => setRemoving(null)} />
  }

  return (
    <Dialog open={open} onClose={close} title={`Members of ${project.name}`} size="wide">
      {members.isPending && <Spinner label="Loading members…" showLabel />}
      {members.isError && <ApiErrorBanner error={members.error} onRetry={() => void members.refetch()} />}
      {members.data && (
        <ul className={styles.list} aria-label="Members">
          {members.data.map((member) => (
            <li key={member.userId} className={styles.member}>
              <div className={styles.who}>
                <span className={styles.name}>{member.name}</span>
                <span className={styles.email}>{member.email}</span>
              </div>
              {member.owner ? (
                <Badge tone="info">Owner</Badge>
              ) : (
                canManage && (
                  <Button variant="ghost" size="sm" onClick={() => setRemoving(member)} aria-label={`Remove ${member.name}`}>
                    Remove
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && <AddMemberForm projectId={project.id} />}
      {project.archived && <p className="muted">This project is archived, so its members can’t change.</p>}
    </Dialog>
  )
}

function AddMemberForm({ projectId }: { projectId: string }) {
  const add = useAddMember(projectId)
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validate({ email }, { email: [rules.required(), rules.email()] }).email
    setError(found)
    if (found) {
      inputRef.current?.focus()
      return
    }
    add.mutate(email.trim(), {
      onSuccess: (member) => {
        toast.show(`${member.name} added to the project`)
        setEmail('')
        inputRef.current?.focus()
      },
      onError: (failure) => {
        setError(emailErrorFrom(failure))
        inputRef.current?.focus()
      },
    })
  }

  const otherError = add.isError && !emailErrorFrom(add.error)

  return (
    <form className={styles.add} onSubmit={handleSubmit} noValidate>
      <h3 className={styles.addTitle}>Add a member</h3>
      {otherError && <ApiErrorBanner error={add.error} />}
      <div className={styles.addRow}>
        <TextField
          ref={inputRef}
          label="Email of an existing user"
          name="email"
          type="email"
          autoComplete="off"
          value={email}
          error={error}
          onChange={(event) => {
            setEmail(event.target.value)
            setError(undefined)
          }}
        />
        <Button type="submit" loading={add.isPending}>
          Add member
        </Button>
      </div>
    </form>
  )
}

function RemoveStep({ project, member, onDone }: { project: ProjectResponse; member: MemberResponse; onDone: () => void }) {
  const remove = useRemoveMember(project.id)
  const toast = useToast()
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open
      onClose={onDone}
      title="Remove member?"
      initialFocusRef={cancelRef}
      preventClose={remove.isPending}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onDone} disabled={remove.isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(member.userId, {
                onSuccess: () => {
                  toast.show(`${member.name} removed from the project`)
                  onDone()
                },
              })
            }
          >
            Remove member
          </Button>
        </>
      }
    >
      {remove.isError && <ApiErrorBanner error={remove.error} />}
      <p>
        Remove <strong>{member.name}</strong> ({member.email}) from “{project.name}”? Tasks assigned to them become
        unassigned.
      </p>
    </Dialog>
  )
}
