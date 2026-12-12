import { useId, type ReactNode } from 'react'
import styles from './Card.module.css'

export interface CardProps {
  /** Heading shown at the top; the card becomes a labelled region. */
  title?: ReactNode
  headingLevel?: 2 | 3
  /** Buttons or links on the right of the heading. */
  actions?: ReactNode
  as?: 'section' | 'article' | 'div'
  className?: string
  children: ReactNode
}

/** White panel that groups related content; used for every boxed area so spacing stays the same. */
export function Card({ title, headingLevel = 2, actions, as: Tag = 'section', className, children }: CardProps) {
  const titleId = useId()
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <Tag
      className={[styles.card, className].filter(Boolean).join(' ')}
      aria-labelledby={title && Tag !== 'div' ? titleId : undefined}
    >
      {(title || actions) && (
        <div className={styles.header}>
          {title && <Heading id={titleId}>{title}</Heading>}
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  )
}
