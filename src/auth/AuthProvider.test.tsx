import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { apiRequest } from '../api/client'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'
import { SEED_IDS, SEED_PASSWORD } from '../mocks/db'
import { renderWithProviders } from '../test/renderWithProviders'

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

describe('AuthProvider state', () => {
  it('starts signed out and updates isAuthenticated on signIn/signOut', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    expect(result.current).toMatchObject({ token: null, isAuthenticated: false })

    act(() => result.current.signIn('jwt-token'))
    expect(result.current).toMatchObject({ token: 'jwt-token', isAuthenticated: true })

    act(() => result.current.signOut())
    expect(result.current).toMatchObject({ token: null, isAuthenticated: false })
  })

  it('records why the user was signed out, and clears it on the next sign-in', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    expect(result.current.signOutReason).toBeNull()

    act(() => result.current.signIn('jwt-token'))
    act(() => result.current.signOut('expired'))
    expect(result.current.signOutReason).toBe('expired')

    act(() => result.current.signIn('jwt-token'))
    expect(result.current.signOutReason).toBeNull()

    // `onClick={signOut}` passes a click event: that is an ordinary logout.
    act(() => result.current.signOut({ type: 'click' } as never))
    expect(result.current.signOutReason).toBe('user')
  })

  it('keeps signIn/signOut stable across renders', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })
    const { signIn, signOut } = result.current

    act(() => result.current.signIn('jwt-token'))

    expect(result.current.signIn).toBe(signIn)
    expect(result.current.signOut).toBe(signOut)
  })

  it('never persists the token to browser storage', () => {
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider })

    act(() => result.current.signIn('jwt-token'))

    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
    expect(document.cookie).not.toContain('jwt-token')
  })

  it('starts signed out again after a remount (like a page reload) and clears the token on unmount', async () => {
    const fetchMock = stubFetch()
    const first = renderHook(() => useAuth(), { wrapper: AuthProvider })
    act(() => first.result.current.signIn('jwt-token'))
    first.unmount()

    const second = renderHook(() => useAuth(), { wrapper: AuthProvider })
    await apiRequest('/api/projects')

    expect(second.result.current.isAuthenticated).toBe(false)
    expect(authHeaderOf(fetchMock, '/api/projects')).toBeNull()
  })

  it('useAuth throws a clear error outside AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside <AuthProvider>')
  })
})

describe('protected routes', () => {
  async function signInAsAlice() {
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.type(screen.getByLabelText('Password'), SEED_PASSWORD)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  }

  it('redirects to login, remembers the requested page (with its query) and opens it after sign-in', async () => {
    renderWithProviders(<App />, `/projects/${SEED_IDS.website}?status=TODO`)
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()

    await signInAsAlice()

    expect(await screen.findByRole('heading', { level: 1, name: 'Website redesign' })).toBeInTheDocument()
  })

  it('logging out from the profile page returns to login and blocks protected pages again', async () => {
    renderWithProviders(<App />, '/profile')
    await signInAsAlice()
    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(screen.queryByRole('heading', { name: 'Profile' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })
})
