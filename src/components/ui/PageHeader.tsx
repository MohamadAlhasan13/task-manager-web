import type { ReactNode } from 'react'
import { Link } from 'react-router'
import styles from './PageHeader.module.css'

export interface PageHeaderProps {
  /** The page's only <h1>. */
  title: ReactNode
  description?: ReactNode
  /** Link above the title, for example back to the project. */
  back?: { to: string; label: string }
  /** Main buttons for the page, for example "New task". */
  actions?: ReactNode
}

/** Same title area on every page: optional back link, heading, description and actions. */
export function PageHeader({ title, description, back, actions }: PageHeaderProps) {
  return (
    <div className={styles.header}>
      <div>
        {back && (
          <Link className={styles.back} to={back.to}>
            ← {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  )
}
