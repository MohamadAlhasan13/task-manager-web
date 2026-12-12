import { useSearchParams } from 'react-router'
import { TASK_PRIORITIES, TASK_SORTS, TASK_STATUSES, type TaskPriority, type TaskQuery, type TaskSort, type TaskStatus } from '../../api/types'

export type TaskView = 'list' | 'board'

export interface TaskFilters {
  q: string
  status?: TaskStatus
  priority?: TaskPriority
  /** A member's id, or "none" for unassigned. */
  assigneeId?: string
  sort: TaskSort
  /** Zero-based, like the API (the URL shows it one-based). */
  page: number
  view: TaskView
}

/** Tasks per page in the list. Small enough that paging is visible on the seed data (25 tasks). */
export const TASK_PAGE_SIZE = 10
export const DEFAULT_SORT: TaskSort = 'createdAt,desc'

const pick = <T extends string>(allowed: readonly T[], value: string | null): T | undefined =>
  allowed.find((item) => item === value)

/** Reads the filters from the URL. Unknown values fall back to the default instead of failing. */
export function parseTaskFilters(params: URLSearchParams): TaskFilters {
  const page = Number(params.get('page'))
  return {
    q: params.get('q')?.trim() ?? '',
    status: pick(TASK_STATUSES, params.get('status')),
    priority: pick(TASK_PRIORITIES, params.get('priority')),
    assigneeId: params.get('assignee') || undefined,
    sort: pick(TASK_SORTS, params.get('sort')) ?? DEFAULT_SORT,
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
    view: params.get('view') === 'board' ? 'board' : 'list',
  }
}

/** The API query for the filters (without paging), with defaults left out so cache keys stay short. */
export function filterQuery(filters: TaskFilters): TaskQuery {
  return {
    ...(filters.q ? { q: filters.q } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.assigneeId ? { assigneeId: filters.assigneeId } : {}),
    ...(filters.sort !== DEFAULT_SORT ? { sort: filters.sort } : {}),
  }
}

export const hasActiveFilters = (filters: TaskFilters) =>
  Boolean(filters.q || filters.status || filters.priority || filters.assigneeId)

const PARAM: Record<Exclude<keyof TaskFilters, 'page'>, string> = {
  q: 'q',
  status: 'status',
  priority: 'priority',
  assigneeId: 'assignee',
  sort: 'sort',
  view: 'view',
}

/**
 * Task filters, sort, page and view live in the URL: a filtered list can be bookmarked or shared,
 * and Back returns to it. Changing a filter goes back to page 1.
 */
export function useTaskFilters() {
  const [params, setParams] = useSearchParams()
  const filters = parseTaskFilters(params)

  function update(changes: Partial<Omit<TaskFilters, 'page'>>, options: { replace?: boolean } = {}) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes) as Array<[keyof typeof PARAM, string | undefined]>) {
          const isDefault = !value || (key === 'sort' && value === DEFAULT_SORT) || (key === 'view' && value === 'list')
          if (isDefault) next.delete(PARAM[key])
          else next.set(PARAM[key], value)
        }
        // A different view shows the same tasks; anything else changes which tasks match.
        if (Object.keys(changes).some((key) => key !== 'view')) next.delete('page')
        return next
      },
      { replace: options.replace },
    )
  }

  function setPage(page: number, options: { replace?: boolean } = {}) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (page > 0) next.set('page', String(page + 1))
        else next.delete('page')
        return next
      },
      { replace: options.replace },
    )
  }

  function clear() {
    update({ q: undefined, status: undefined, priority: undefined, assigneeId: undefined })
  }

  return { filters, update, setPage, clear }
}
