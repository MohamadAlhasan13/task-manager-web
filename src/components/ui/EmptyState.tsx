import type { ReactNode } from 'react'
import styles from './EmptyState.module.css'

export interface EmptyStateProps {
  title: string
  /** Why it is empty and what the user can do. */
  message?: ReactNode
  /** Usually one button, for example "New project". */
  action?: ReactNode
}

/** Shown instead of an empty list, so the page explains itself and offers the next step. */
export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <h2 className={styles.title}>{title}</h2>
      {message && <p className={styles.message}>{message}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}
