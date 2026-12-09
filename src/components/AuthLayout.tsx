import { useId, type ReactNode } from 'react'
import styles from './AuthLayout.module.css'

export interface AuthLayoutProps {
  title: string
  children: ReactNode
  /** Links under the form, for example "No account? Create one". */
  footer?: ReactNode
}

/** Centred card used by the signed-out pages (login, registration, not found). */
export function AuthLayout({ title, children, footer }: AuthLayoutProps) {
  const titleId = useId()
  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby={titleId}>
        <p className={styles.brand}>Task Manager</p>
        <h1 id={titleId} className={styles.title}>
          {title}
        </h1>
        {children}
        {footer && <div className={styles.footer}>{footer}</div>}
      </section>
    </main>
  )
}
