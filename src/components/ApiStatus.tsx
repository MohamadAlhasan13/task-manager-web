import { useEffect, useState } from 'react'
import { api, API_BASE_URL } from '../api/client'

type Status = 'checking' | 'up' | 'down'

/** Small indicator that proves the frontend can reach the backend (GET /api/health). */
export function ApiStatus() {
  const [status, setStatus] = useState<Status>('checking')

  useEffect(() => {
    let cancelled = false
    api
      .health()
      .then((res) => {
        if (!cancelled) setStatus(res.status === 'UP' ? 'up' : 'down')
      })
      .catch(() => {
        if (!cancelled) setStatus('down')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const label = {
    checking: 'Checking API…',
    up: 'API connected',
    down: 'API unreachable',
  }[status]

  return (
    <p className={`api-status api-status--${status}`} role="status" title={API_BASE_URL}>
      <span className="dot" aria-hidden="true" /> {label}
    </p>
  )
}
