import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './client'
import { tokenStore } from './tokenStore'

function stubFetch(response: () => Response) {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(response()))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function sentHeaders(fetchMock: ReturnType<typeof stubFetch>, call = 0) {
  return new Headers(fetchMock.mock.calls[call][1]?.headers)
}

describe('apiRequest', () => {
  it('sends the bearer token from the token store and parses JSON', async () => {
    const fetchMock = stubFetch(() => new Response('{"ok":true}', { status: 200 }))
    tokenStore.set('abc123')

    const result = await apiRequest<{ ok: boolean }>('/api/projects')

    expect(result).toEqual({ ok: true })
    expect(sentHeaders(fetchMock).get('Authorization')).toBe('Bearer abc123')
    expect(sentHeaders(fetchMock).get('Accept')).toBe('application/json')
  })

  it('sends no Authorization header when signed out', async () => {
    const fetchMock = stubFetch(() => new Response('{}', { status: 200 }))

    await apiRequest('/api/health')

    expect(sentHeaders(fetchMock).has('Authorization')).toBe(false)
  })

  it('reads the token on every request, not once', async () => {
    const fetchMock = stubFetch(() => new Response('{}', { status: 200 }))

    tokenStore.set('first')
    await apiRequest('/api/projects')
    tokenStore.set(null)
    await apiRequest('/api/projects')

    expect(sentHeaders(fetchMock, 0).get('Authorization')).toBe('Bearer first')
    expect(sentHeaders(fetchMock, 1).has('Authorization')).toBe(false)
  })

  it('adds a JSON Content-Type only when there is a body', async () => {
    const fetchMock = stubFetch(() => new Response('{}', { status: 200 }))

    await apiRequest('/api/projects', { method: 'POST', body: '{"name":"x"}' })
    await apiRequest('/api/projects')

    expect(sentHeaders(fetchMock, 0).get('Content-Type')).toBe('application/json')
    expect(sentHeaders(fetchMock, 1).has('Content-Type')).toBe(false)
  })

  it('returns undefined for 204 No Content', async () => {
    stubFetch(() => new Response(null, { status: 204 }))

    await expect(apiRequest('/api/projects/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('throws ApiError with the server error body', async () => {
    const body = { timestamp: '', status: 401, error: 'Unauthorized', message: 'Authentication required', path: '/api/projects' }
    stubFetch(() => new Response(JSON.stringify(body), { status: 401 }))

    const error = await apiRequest('/api/projects').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect((error as ApiError).message).toBe('Authentication required')
    expect((error as ApiError).body?.path).toBe('/api/projects')
  })

  it('throws ApiError with a null body when the error is not JSON', async () => {
    stubFetch(() => new Response('<html>Bad Gateway</html>', { status: 502 }))

    const error = (await apiRequest('/api/projects').catch((e: unknown) => e)) as ApiError

    expect(error.status).toBe(502)
    expect(error.body).toBeNull()
    expect(error.message).toBe('Request failed with status 502')
  })
})
