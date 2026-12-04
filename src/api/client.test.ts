import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest, setTokenProvider } from './client'

describe('apiRequest', () => {
  it('sends the bearer token and parses JSON', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('{"ok":true}', { status: 200 })))
    vi.stubGlobal('fetch', fetchMock)
    setTokenProvider(() => 'abc123')

    const result = await apiRequest<{ ok: boolean }>('/api/projects')

    expect(result).toEqual({ ok: true })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer abc123')
    setTokenProvider(() => null)
  })

  it('throws ApiError with the server error body', async () => {
    const body = { timestamp: '', status: 401, error: 'Unauthorized', message: 'Authentication required', path: '/api/projects', fieldErrors: null }
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 401 }))))

    const error = await apiRequest('/api/projects').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect((error as ApiError).message).toBe('Authentication required')
  })
})
