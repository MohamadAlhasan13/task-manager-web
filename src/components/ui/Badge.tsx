import type { ReactNode } from 'react'
import styles from './Badge.module.css'

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

export interface BadgeProps {
  tone?: Tone
  children: ReactNode
}

/**
 * Small coloured label (status, priority, role, "Archived", "Overdue").
 * The text always carries the meaning; colour is only a second hint.
 */
export function Badge({ tone = 'neutral', children }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>
}
