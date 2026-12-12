const dayOptions = { month: 'short', day: 'numeric', year: 'numeric' } as const
const dueDateFormat = new Intl.DateTimeFormat('en-US', { ...dayOptions, timeZone: 'UTC' })
const localDayFormat = new Intl.DateTimeFormat('en-US', dayOptions)
const dateTimeFormat = new Intl.DateTimeFormat('en-US', { ...dayOptions, hour: 'numeric', minute: '2-digit' })

/**
 * "Dec 1, 2026" from a due date ("2026-12-01"). A due date is a calendar day, not a moment, so it is
 * read in UTC, like the backend, and never shifts a day in other time zones.
 */
export function formatDate(dueDate: string): string {
  return dueDateFormat.format(new Date(`${dueDate}T00:00:00Z`))
}

/**
 * "Dec 1, 2026" from a timestamp: the day it was in the user's own time zone, so it agrees with
 * formatDateTime. `timeZone` is for tests.
 */
export function formatDay(timestamp: string, timeZone?: string): string {
  const format = timeZone ? new Intl.DateTimeFormat('en-US', { ...dayOptions, timeZone }) : localDayFormat
  return format.format(new Date(timestamp))
}

/** "Dec 1, 2026, 9:30 AM" in the user's own time zone, for comments and activity. */
export function formatDateTime(value: string): string {
  return dateTimeFormat.format(new Date(value))
}
