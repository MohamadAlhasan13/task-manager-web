import { useRef, useState, type FormEvent } from 'react'
import { describeError } from '../../api/errors'
import { useAddComment, useComments, useDeleteComment, useEditComment } from '../../api/hooks/tasks'
import type { CommentResponse } from '../../api/types'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { useToast } from '../../components/toast/useToast'
import { Button, Card, ConfirmDialog, Spinner, TextArea } from '../../components/ui'
import { rules, serverFieldErrors, validate } from '../../forms/validation'
import { formatDateTime } from '../../utils/format'
import styles from './TaskComments.module.css'

export interface TaskCommentsProps {
  taskId: string
  /** False for an archived project: comments can be read, not added, edited or deleted. */
  canComment: boolean
  /** The signed-in user: they may edit and delete their own comments (D-48). */
  myId?: string
}

/** Sketch 4's comments: oldest first, Edit and Delete on my own, then the form to add one. */
export function TaskComments({ taskId, canComment, myId }: TaskCommentsProps) {
  const comments = useComments(taskId)
  const remove = useDeleteComment(taskId)
  const toast = useToast()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<CommentResponse | null>(null)
  const count = comments.data?.length

  function confirmDelete(comment: CommentResponse) {
    remove.mutate(comment.id, {
      onSuccess: () => {
        toast.show('Comment deleted')
        setDeleting(null)
      },
      onError: (error) => {
        toast.show(describeError(error).message, 'danger')
        setDeleting(null)
      },
    })
  }

  return (
    <Card title={count === undefined ? 'Comments' : `Comments (${count})`}>
      {comments.isPending && <Spinner label="Loading comments…" showLabel />}
      {comments.isError && <ApiErrorBanner error={comments.error} onRetry={() => void comments.refetch()} />}
      {comments.data?.length === 0 && <p className="muted">No comments yet.</p>}
      {comments.data && comments.data.length > 0 && (
        <ol className={styles.list} aria-label="Comments">
          {comments.data.map((comment) => {
            const mine = canComment && myId !== undefined && comment.author.id === myId
            const when = formatDateTime(comment.createdAt)
            return (
              <li key={comment.id} className={styles.comment}>
                <div className={styles.header}>
                  <p className={styles.meta}>
                    <span className={styles.author}>{comment.author.name}</span> ·{' '}
                    <time dateTime={comment.createdAt}>{when}</time>
                    {comment.editedAt && (
                      <>
                        {' '}
                        · <span title={`Edited ${formatDateTime(comment.editedAt)}`}>edited</span>
                      </>
                    )}
                  </p>
                  {mine && editingId !== comment.id && (
                    <div className={styles.commentActions}>
                      <Button variant="ghost" size="sm" onClick={() => setEditingId(comment.id)} aria-label={`Edit your comment from ${when}`}>
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleting(comment)} aria-label={`Delete your comment from ${when}`}>
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
                {editingId === comment.id ? (
                  <EditCommentForm
                    taskId={taskId}
                    comment={comment}
                    onDone={() => setEditingId(null)}
                    onReload={() => void comments.refetch()}
                  />
                ) : (
                  <p className={styles.body}>{comment.body}</p>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {canComment ? (
        <AddCommentForm taskId={taskId} />
      ) : (
        <p className="muted">This project is archived, so comments can’t be added, edited or deleted.</p>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete comment?"
        message="Delete your comment? This can’t be undone."
        confirmLabel="Delete comment"
        tone="danger"
        busy={remove.isPending}
        onConfirm={() => deleting && confirmDelete(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </Card>
  )
}

interface EditCommentFormProps {
  taskId: string
  comment: CommentResponse
  onDone: () => void
  /** After a 409: reload the comments, so the next Save uses the latest version. */
  onReload: () => void
}

function EditCommentForm({ taskId, comment, onDone, onReload }: EditCommentFormProps) {
  const save = useEditComment(taskId)
  const [body, setBody] = useState(comment.body)
  const [error, setError] = useState<string | undefined>()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validate({ body }, { body: [rules.required(), rules.maxLength(2000)] }).body
    setError(found)
    if (found) return
    save.mutate(
      { commentId: comment.id, body: body.trim(), version: comment.version },
      {
        onSuccess: onDone,
        onError: (failure) => setError(serverFieldErrors(failure).body),
      },
    )
  }

  const otherError = save.isError && !serverFieldErrors(save.error).body

  return (
    <form className={styles.editForm} onSubmit={handleSubmit} noValidate>
      {otherError && (
        <ApiErrorBanner
          error={save.error}
          onReload={() => {
            save.reset()
            onReload()
          }}
        />
      )}
      <TextArea
        label="Edit comment"
        name="body"
        rows={3}
        maxLength={2000}
        value={body}
        error={error}
        autoFocus
        onChange={(event) => {
          setBody(event.target.value)
          setError(undefined)
        }}
      />
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Save
        </Button>
      </div>
    </form>
  )
}

function AddCommentForm({ taskId }: { taskId: string }) {
  const add = useAddComment(taskId)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | undefined>()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validate({ body }, { body: [rules.required(), rules.maxLength(2000)] }).body
    setError(found)
    if (found) {
      inputRef.current?.focus()
      return
    }
    add.mutate(body.trim(), {
      onSuccess: () => setBody(''),
      onError: (failure) => setError(serverFieldErrors(failure).body),
    })
  }

  const otherError = add.isError && !serverFieldErrors(add.error).body

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {otherError && <ApiErrorBanner error={add.error} />}
      <TextArea
        ref={inputRef}
        label="Add a comment"
        name="body"
        rows={3}
        maxLength={2000}
        value={body}
        error={error}
        onChange={(event) => {
          setBody(event.target.value)
          setError(undefined)
        }}
      />
      <div className={styles.actions}>
        <Button type="submit" loading={add.isPending}>
          Comment
        </Button>
      </div>
    </form>
  )
}
