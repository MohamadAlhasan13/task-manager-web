import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from 'react'
import { TASK_PRIORITIES, TASK_SORTS, TASK_STATUSES, type MemberResponse } from '../../api/types'
import { Button, Select, TextField } from '../../components/ui'
import { PRIORITY_LABEL, SORT_LABEL, STATUS_LABEL } from './taskLabels'
import { hasActiveFilters, type TaskFilters, type TaskView } from './useTaskFilters'
import styles from './TaskToolbar.module.css'

/** How long typing pauses before the search runs. */
export const SEARCH_DELAY_MS = 300

export interface TaskToolbarProps {
  filters: TaskFilters
  members: MemberResponse[] | undefined
  onChange: (changes: Partial<Omit<TaskFilters, 'page'>>, options?: { replace?: boolean }) => void
  onClear: () => void
  /** For example the owner's "New task" button. */
  actions?: ReactNode
}

/** Sketch 3's filter bar: search, status, priority, assignee, sort, and the List / Board switch. */
export function TaskToolbar({ filters, members, onChange, onClear, actions }: TaskToolbarProps) {
  const assigneeOptions = [
    { value: 'none', label: 'Unassigned' },
    ...(members ?? []).map((member) => ({ value: member.userId, label: member.name })),
  ]

  return (
    <div className={styles.toolbar}>
      <div className={styles.filters} role="search" aria-label="Filter tasks">
        <SearchBox value={filters.q} onSearch={(q) => onChange({ q }, { replace: true })} />
        <Select
          label="Status"
          placeholder="Any status"
          options={TASK_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }))}
          value={filters.status ?? ''}
          onChange={(event) => onChange({ status: (event.target.value || undefined) as TaskFilters['status'] })}
        />
        <Select
          label="Priority"
          placeholder="Any priority"
          options={TASK_PRIORITIES.map((value) => ({ value, label: PRIORITY_LABEL[value] }))}
          value={filters.priority ?? ''}
          onChange={(event) => onChange({ priority: (event.target.value || undefined) as TaskFilters['priority'] })}
        />
        <Select
          label="Assignee"
          placeholder="Anyone"
          options={assigneeOptions}
          value={filters.assigneeId ?? ''}
          onChange={(event) => onChange({ assigneeId: event.target.value || undefined })}
        />
        <Select
          label="Sort"
          options={TASK_SORTS.map((value) => ({ value, label: SORT_LABEL[value] }))}
          value={filters.sort}
          onChange={(event) => onChange({ sort: event.target.value as TaskFilters['sort'] })}
        />
      </div>
      <div className={styles.row}>
        <ViewSwitch view={filters.view} onChange={(view) => onChange({ view })} />
        <div className={styles.actions}>
          {hasActiveFilters(filters) && (
            <Button variant="ghost" size="sm" onClick={onClear}>
              Clear filters
            </Button>
          )}
          {actions}
        </div>
      </div>
    </div>
  )
}

/**
 * Searches after a short pause in typing, or at once on Enter. Follows the URL when it changes
 * from outside (Clear filters, Back), but not when the URL catches up with an earlier keystroke:
 * that would undo what was typed since.
 */
function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  const [sent, setSent] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (value !== sent) {
      setText(value)
      setSent(value)
    }
  }

  function search(q: string) {
    setSent(q)
    onSearch(q)
  }
  const searchLater = useEffectEvent(search)

  useEffect(() => {
    const q = text.trim()
    if (q === sent) return
    const timer = setTimeout(() => searchLater(q), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, sent])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (text.trim() !== sent) search(text.trim())
  }

  return (
    <form className={styles.search} onSubmit={handleSubmit}>
      <TextField
        label="Search"
        type="search"
        name="q"
        placeholder="Task title…"
        maxLength={200}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </form>
  )
}

function ViewSwitch({ view, onChange }: { view: TaskView; onChange: (view: TaskView) => void }) {
  return (
    <fieldset className={styles.view}>
      <legend className="visually-hidden">View</legend>
      {(['list', 'board'] as const).map((option) => (
        <label key={option} className={styles.viewOption}>
          <input
            type="radio"
            name="task-view"
            value={option}
            checked={view === option}
            onChange={() => onChange(option)}
          />
          <span>{option === 'list' ? 'List' : 'Board'}</span>
        </label>
      ))}
    </fieldset>
  )
}
