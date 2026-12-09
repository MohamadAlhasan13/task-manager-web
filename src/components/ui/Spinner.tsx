import styles from './Spinner.module.css'

export interface SpinnerProps {
  /** Text read by screen readers (and shown when showLabel is set). */
  label?: string
  showLabel?: boolean
  size?: 'sm' | 'md'
  /** Inside another control (for example a loading button): hidden from screen readers. */
  decorative?: boolean
}

export function Spinner({ label = 'Loading…', showLabel = false, size = 'md', decorative = false }: SpinnerProps) {
  const className = [styles.spinner, size === 'sm' && styles.sm, decorative && styles.decorative]
    .filter(Boolean)
    .join(' ')

  if (decorative) {
    return (
      <span className={className} aria-hidden="true">
        <span className={styles.circle} />
      </span>
    )
  }
  return (
    <span className={className} role="status">
      <span className={styles.circle} aria-hidden="true" />
      <span className={showLabel ? undefined : 'visually-hidden'}>{label}</span>
    </span>
  )
}
