import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import styles from './Dialog.module.css'

export interface DialogProps {
  open: boolean
  /** Called on Escape, the close button or a click on the backdrop. */
  onClose: () => void
  title: string
  children: ReactNode
  /** Buttons row, for example Cancel + Save. Use <DialogFooter> instead when the buttons belong inside a form in the body. */
  footer?: ReactNode
  /** Element to focus when the dialog opens; defaults to the first focusable element in the content. */
  initialFocusRef?: RefObject<HTMLElement | null>
  size?: 'md' | 'wide'
  /** Set while a save is running, so Escape and backdrop clicks cannot close it half-way. */
  preventClose?: boolean
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Accessible modal dialog: role="dialog" + aria-modal, labelled by its title, keeps Tab focus inside,
 * closes on Escape, locks page scroll and returns focus to the element that opened it.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  initialFocusRef,
  size = 'md',
  preventClose = false,
}: DialogProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  // Read the latest values inside the effect without re-running it (which would steal focus).
  const onCloseRef = useRef(onClose)
  const preventCloseRef = useRef(preventClose)
  useEffect(() => {
    onCloseRef.current = onClose
    preventCloseRef.current = preventClose
  })

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current
    // Start in the content (usually the first form field), not on the close button.
    const first =
      initialFocusRef?.current ??
      bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog?.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog
    first?.focus()

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        if (!preventCloseRef.current) onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (focusable.length === 0) {
        event.preventDefault()
        return
      }
      const firstEl = focusable[0]
      const lastEl = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === firstEl || document.activeElement === dialog)) {
        event.preventDefault()
        lastEl.focus()
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault()
        firstEl.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      opener?.focus()
    }
  }, [open, initialFocusRef])

  if (!open) return null

  return createPortal(
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        // Only a press that starts on the backdrop itself closes; dragging out of a text field does not.
        if (event.target === event.currentTarget && !preventClose) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className={[styles.dialog, size === 'wide' && styles.wide].filter(Boolean).join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className={styles.header}>
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            disabled={preventClose}
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>
        <div ref={bodyRef} className={styles.body}>
          {children}
        </div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/**
 * The dialog's button row, for content that renders its own buttons (for example a form whose
 * content changes while the dialog stays open). Looks the same as the `footer` prop.
 */
export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className={`${styles.footer} ${styles.inBody}`}>{children}</div>
}
