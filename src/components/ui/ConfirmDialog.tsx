import { useRef, type ReactNode } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  /** What will happen, in plain words, for example "Archive "Website"? Members can still read it." */
  message: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** "danger" for destructive actions such as delete or archive. */
  tone?: 'primary' | 'danger'
  /** Set while the action runs: shows a spinner and blocks closing. */
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Asks before a destructive or important action. Focus starts on Cancel, so pressing Enter
 * straight away never deletes anything.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      initialFocusRef={cancelRef}
      preventClose={busy}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {typeof message === 'string' ? <p>{message}</p> : message}
    </Dialog>
  )
}
