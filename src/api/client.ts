import { tokenStore } from './tokenStore'
import type { ApiErrorBody, HealthResponse } from './types'

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/$/, '')

/**
 * Thrown for any non-2xx response. `body` is set when the server sent an ApiError JSON body.
 * `status` is 0 when the server could not be reached at all.
 */
export class ApiError extends Error {
  readonly status: number
  readonly body: ApiErrorBody | null
  /** Seconds to wait, from the Retry-After header of a 429. */
  readonly retryAfterSeconds: number | null

  constructor(status: number, body: ApiErrorBody | null, retryAfterSeconds: number | null = null) {
    super(body?.message ?? (status === 0 ? 'Could not reach the server' : `Request failed with status ${status}`))
    this.name = 'ApiError'
    this.status = status
    this.body = body
    this.retryAfterSeconds = retryAfterSeconds
  }
}

type QueryValue = string | number | boolean | null | undefined

/** Builds "?a=1&b=x", leaving out empty values. */
export function toQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  /** Sent as JSON. */
  json?: unknown
}

/** Typed fetch wrapper: adds JSON headers and the bearer token, and turns errors into ApiError. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { json, ...init } = options
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  const token = tokenStore.get()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      body: json === undefined ? undefined : JSON.stringify(json),
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new ApiError(0, null)
  }

  if (!response.ok) {
    let body: ApiErrorBody | null = null
    try {
      body = (await response.json()) as ApiErrorBody
    } catch {
      // Non-JSON error (e.g. proxy or network page): keep body null.
    }
    const retryAfter = Number.parseInt(response.headers.get('Retry-After') ?? '', 10)
    throw new ApiError(response.status, body, Number.isNaN(retryAfter) ? null : retryAfter)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export const api = {
  health: () => apiRequest<HealthResponse>('/api/health'),
}
