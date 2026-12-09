import type { ReactNode } from 'react'
import { Button } from './Button'
import styles from './ErrorBanner.module.css'

export interface ErrorBannerProps {
  title?: string
  message: ReactNode
  /** Shows a "Try again" button (or the given label). */
  onRetry?: () => void
  retryLabel?: string
  /** "warning" for recoverable problems such as "changed by someone else". */
  tone?: 'danger' | 'warning'
}

/** Page- or form-level error, announced to screen readers as soon as it appears. */
export function ErrorBanner({ title, message, onRetry, retryLabel = 'Try again', tone = 'danger' }: ErrorBannerProps) {
  return (
    <div className={[styles.banner, tone === 'warning' && styles.warning].filter(Boolean).join(' ')} role="alert">
      <p className={styles.text}>
        {title && <strong className={styles.title}>{title}</strong>}
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  )
}
