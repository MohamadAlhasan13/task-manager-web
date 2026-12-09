import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest, toQueryString } from './client'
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

  it('sends `json` as a JSON body, with Content-Type only when there is a body', async () => {
    const fetchMock = stubFetch(() => new Response('{}', { status: 200 }))

    await apiRequest('/api/projects', { method: 'POST', json: { name: 'x', description: undefined } })
    await apiRequest('/api/projects')

    expect(sentHeaders(fetchMock, 0).get('Content-Type')).toBe('application/json')
    expect(fetchMock.mock.calls[0][1]?.body).toBe('{"name":"x"}')
    expect(sentHeaders(fetchMock, 1).has('Content-Type')).toBe(false)
    expect(fetchMock.mock.calls[1][1]?.body).toBeUndefined()
  })

  it('keeps null in a JSON body (PATCH uses null to clear a field)', async () => {
    const fetchMock = stubFetch(() => new Response('{}', { status: 200 }))

    await apiRequest('/api/tasks/1', { method: 'PATCH', json: { dueDate: null } })

    expect(fetchMock.mock.calls[0][1]?.body).toBe('{"dueDate":null}')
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

  it('throws ApiError with status 0 when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))

    const error = (await apiRequest('/api/projects').catch((e: unknown) => e)) as ApiError

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.message).toBe('Could not reach the server')
  })

  it('reads Retry-After from a 429', async () => {
    stubFetch(() => new Response('{"message":"Too many requests, please try again later"}', { status: 429, headers: { 'Retry-After': '42' } }))

    const error = (await apiRequest('/api/auth/login').catch((e: unknown) => e)) as ApiError

    expect(error.status).toBe(429)
    expect(error.retryAfterSeconds).toBe(42)
  })
})

describe('toQueryString', () => {
  it('leaves out empty values and encodes the rest', () => {
    expect(toQueryString({ q: 'a b&c', status: undefined, assigneeId: '', page: 0, archived: false })).toBe(
      '?q=a+b%26c&page=0&archived=false',
    )
    expect(toQueryString({ q: undefined })).toBe('')
  })
})
