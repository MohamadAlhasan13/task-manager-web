import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../api/client'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

function stubFetch() {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(new Response('{"status":"UP","timestamp":""}', { status: 200 })),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function authHeaderOf(fetchMock: ReturnType<typeof stubFetch>, url: string) {
  const call = fetchMock.mock.calls.find(([calledUrl]) => calledUrl.endsWith(url))
  if (!call) throw new Error(`no request to ${url}`)
  return new Headers(call[1]?.headers).get('Authorization')
}

/** Test-only sign-in control: login is wired to the API in Phase 2. */
function SignInButton({ token = 'jwt-token' }: { token?: string }) {
  const { signIn } = useAuth()
  return <button onClick={() => signIn(token)}>test sign in</button>
}

describe('token timing (regression)', () => {
  it('attaches the token to a request made right after signIn in the same handler', async () => {
    const fetchMock = stubFetch()
    function LoginThenLoad() {
      const { signIn } = useAuth()
      return (
        <button
          onClick={() => {
            signIn('jwt-token')
            void apiRequest('/api/projects')
          }}
        >
          go
        </button>
      )
    }
    render(<AuthProvider><LoginThenLoad /></AuthProvider>)

    await userEvent.click(screen.getByRole('button', { name: 'go' }))

    expect(authHeaderOf(fetchMock, '/api/projects')).toBe('Bearer jwt-token')
  })

  it('attaches the token to requests from child effects on the first authenticated render', async () => {
    const fetchMock = stubFetch()
    // Child effects run before the provider's own effects: this is the case that broke before.
    function LoadsWhenSignedIn() {
      const { isAuthenticated } = useAuth()
      useEffect(() => {
        if (isAuthenticated) void apiRequest('/api/projects')
      }, [isAuthenticated])
      return null
    }
    render(<AuthProvider><SignInButton /><LoadsWhenSignedIn /></AuthProvider>)

    await userEvent.click(screen.getByRole('button', { name: 'test sign in' }))

    expect(authHeaderOf(fetchMock, '/api/projects')).toBe('Bearer jwt-token')
  })

  it('stops sending the token immediately after signOut', async () => {
    const fetchMock = stubFetch()
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })

    act(() => result.current.signIn('jwt-token'))
    act(() => result.current.signOut())
    await apiRequest('/api/projects')

    expect(authHeaderOf(fetchMock, '/api/projects')).toBeNull()
  })
})
