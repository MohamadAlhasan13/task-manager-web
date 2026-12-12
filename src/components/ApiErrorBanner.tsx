import { describeError } from '../api/errors'
import { ErrorBanner } from './ui'

export interface ApiErrorBannerProps {
  error: unknown
  /** "Try again" for failed loads (network, server, rate limit). */
  onRetry?: () => void
  /** "Reload" for a 409 "changed by someone else": fetch the latest version, then let the user retry. */
  onReload?: () => void
}

/**
 * The one way screens show an API error, so the same problem always reads the same:
 * a stale version offers Reload, a rate limit says how long to wait, a server error hides details.
 * Field errors are shown next to their fields by the form; this banner gives the summary.
 */
export function ApiErrorBanner({ error, onRetry, onReload }: ApiErrorBannerProps) {
  const info = describeError(error)

  if (info.kind === 'staleVersion') {
    return <ErrorBanner tone="warning" title={info.title} message={info.message} onRetry={onReload} retryLabel="Reload" />
  }
  const canRetry = info.kind === 'network' || info.kind === 'server' || info.kind === 'rateLimited' || info.kind === 'unknown'
  return (
    <ErrorBanner
      tone={info.kind === 'rateLimited' ? 'warning' : 'danger'}
      title={info.title}
      message={info.message}
      onRetry={canRetry ? onRetry : undefined}
    />
  )
}
