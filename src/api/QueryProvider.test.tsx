import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { useAuth } from '../auth/useAuth'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { SEED_IDS } from '../mocks/db'
import { tokenFor } from '../mocks/handlers'
import { renderWithProviders } from '../test/renderWithProviders'
import { authApi, projectsApi } from './endpoints'
import { queryKeys } from './queryKeys'

function AuthState() {
  const { isAuthenticated, signOutReason, signIn } = useAuth()
  return (
    <>
      <p>
        {isAuthenticated ? 'signed in' : 'signed out'} / reason: {signOutReason ?? 'none'}
      </p>
      <button onClick={() => signIn(tokenFor(SEED_IDS.alice))}>sign in as Alice</button>
      <button onClick={() => signIn('mock-token.no-such-user')}>sign in with a bad token</button>
    </>
  )
}

function ProjectNames() {
  const { isAuthenticated } = useAuth()
  const projects = useQuery({ queryKey: queryKeys.projects.list(), queryFn: () => projectsApi.list(), enabled: isAuthenticated })
  if (projects.isError) return <ApiErrorBanner error={projects.error} />
  return <ul>{projects.data?.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
}

describe('QueryProvider', () => {
  it('loads data through the mock API once signed in', async () => {
    renderWithProviders(
      <>
        <AuthState />
        <ProjectNames />
      </>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'sign in as Alice' }))

    expect(await screen.findByText('Website redesign')).toBeInTheDocument()
  })

  it('signs the user out with reason "expired" when the API answers 401', async () => {
    renderWithProviders(
      <>
        <AuthState />
        <ProjectNames />
      </>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'sign in with a bad token' }))

    expect(await screen.findByText('signed out / reason: expired')).toBeInTheDocument()
  })

  it('does not treat a wrong password at login as an expired session', async () => {
    function Login() {
      const login = useMutation({
        mutationFn: () => authApi.login({ email: 'alice@example.com', password: 'wrong-password' }),
      })
      return (
        <>
          <button onClick={() => login.mutate()}>bad login</button>
          {login.isError && <p>login failed</p>}
        </>
      )
    }
    renderWithProviders(
      <>
        <AuthState />
        <Login />
      </>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'bad login' }))

    expect(await screen.findByText('login failed')).toBeInTheDocument()
    expect(screen.getByText('signed out / reason: none')).toBeInTheDocument()
  })

  it('empties the cache on sign-out so the next user never sees old data', async () => {
    const holder: { client?: QueryClient } = {}
    function GrabClient() {
      const client = useQueryClient()
      useEffect(() => {
        holder.client = client
      }, [client])
      return null
    }
    function SignOut() {
      const { signOut } = useAuth()
      return <button onClick={() => signOut()}>log out</button>
    }
    renderWithProviders(
      <>
        <AuthState />
        <ProjectNames />
        <GrabClient />
        <SignOut />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'sign in as Alice' }))
    await screen.findByText('Website redesign')
    expect(holder.client?.getQueryData(queryKeys.projects.list())).toBeDefined()

    await userEvent.click(screen.getByRole('button', { name: 'log out' }))

    expect(screen.getByText('signed out / reason: user')).toBeInTheDocument()
    expect(holder.client?.getQueryData(queryKeys.projects.list())).toBeUndefined()
  })
})
