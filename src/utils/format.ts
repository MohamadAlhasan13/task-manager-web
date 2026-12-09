const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

/**
 * "Dec 1, 2026" from a due date ("2026-12-01") or a timestamp. Read in UTC, like the backend,
 * so a due date never shifts a day in other time zones.
 */
export function formatDate(value: string): string {
  return dateFormat.format(new Date(value.length === 10 ? `${value}T00:00:00Z` : value))
}

/** "Dec 1, 2026, 9:30 AM" in the user's own time zone, for comments and activity. */
export function formatDateTime(value: string): string {
  return dateTimeFormat.format(new Date(value))
}
