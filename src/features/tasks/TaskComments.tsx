import { useRef, useState, type FormEvent } from 'react'
import { useAddComment, useComments } from '../../api/hooks/tasks'
import { ApiErrorBanner } from '../../components/ApiErrorBanner'
import { Button, Card, Spinner, TextArea } from '../../components/ui'
import { rules, serverFieldErrors, validate } from '../../forms/validation'
import { formatDateTime } from '../../utils/format'
import styles from './TaskComments.module.css'

export interface TaskCommentsProps {
  taskId: string
  /** False for an archived project: comments can be read, not added. */
  canComment: boolean
}

/** Sketch 4's comments: oldest first, then the form to add one. */
export function TaskComments({ taskId, canComment }: TaskCommentsProps) {
  const comments = useComments(taskId)
  const count = comments.data?.length

  return (
    <Card title={count === undefined ? 'Comments' : `Comments (${count})`}>
      {comments.isPending && <Spinner label="Loading comments…" showLabel />}
      {comments.isError && <ApiErrorBanner error={comments.error} onRetry={() => void comments.refetch()} />}
      {comments.data?.length === 0 && <p className="muted">No comments yet.</p>}
      {comments.data && comments.data.length > 0 && (
        <ol className={styles.list} aria-label="Comments">
          {comments.data.map((comment) => (
            <li key={comment.id} className={styles.comment}>
              <p className={styles.meta}>
                <span className={styles.author}>{comment.author.name}</span> ·{' '}
                <time dateTime={comment.createdAt}>{formatDateTime(comment.createdAt)}</time>
              </p>
              <p className={styles.body}>{comment.body}</p>
            </li>
          ))}
        </ol>
      )}
      {canComment ? (
        <AddCommentForm taskId={taskId} />
      ) : (
        <p className="muted">This project is archived, so no new comments can be added.</p>
      )}
    </Card>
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
