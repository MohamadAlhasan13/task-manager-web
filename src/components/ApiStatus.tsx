import { useEffect, useState } from 'react'
import { api, API_BASE_URL } from '../api/client'
import { USE_MOCK_API } from '../api/mode'
import styles from './ApiStatus.module.css'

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
    up: USE_MOCK_API ? 'Mock API (development data)' : 'API connected',
    down: 'API unreachable',
  }[status]

  return (
    <p className={[styles.status, status !== 'checking' && styles[status]].filter(Boolean).join(' ')} role="status" title={USE_MOCK_API ? 'Requests are answered by the in-browser mock (src/mocks)' : API_BASE_URL}>
      <span className={styles.dot} aria-hidden="true" /> {label}
    </p>
  )
}
