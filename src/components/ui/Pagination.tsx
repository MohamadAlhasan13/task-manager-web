import { Button } from './Button'
import styles from './Pagination.module.css'

export interface PaginationProps {
  /** Zero-based page number, as in the API's PageResponse. */
  page: number
  totalPages: number
  /** Total number of items, shown as "45 tasks". */
  totalElements?: number
  /** Plural noun for the summary, for example "tasks". */
  itemLabel?: string
  onPageChange: (page: number) => void
}

/** Previous/Next paging for the API's PageResponse. Hidden when everything fits on one page. */
export function Pagination({ page, totalPages, totalElements, itemLabel = 'items', onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null
  const isFirst = page <= 0
  const isLast = page >= totalPages - 1

  return (
    <nav className={styles.pagination} aria-label="Pagination">
      {totalElements !== undefined && (
        <p className={styles.summary}>
          {totalElements} {itemLabel}
        </p>
      )}
      <div className={styles.controls}>
        <Button variant="secondary" size="sm" disabled={isFirst} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <p className={styles.page} aria-live="polite">
          Page {page + 1} of {totalPages}
        </p>
        <Button variant="secondary" size="sm" disabled={isLast} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  )
}
