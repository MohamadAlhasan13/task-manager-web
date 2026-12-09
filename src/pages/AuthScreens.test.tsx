import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useNavigate } from 'react-router'
import { describe, expect, it } from 'vitest'
import { App } from '../App'
import { API_BASE_URL } from '../api/client'
import { tokenStore } from '../api/tokenStore'
import { db, SEED_IDS, SEED_PASSWORD } from '../mocks/db'
import { server } from '../mocks/server'
import { renderWithProviders } from '../test/renderWithProviders'

const renderApp = (route: string) => renderWithProviders(<App />, route)

async function fillLogin(email: string, password: string) {
  await userEvent.type(screen.getByLabelText('Email'), email)
  await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

async function signInAsAlice(route = '/login') {
  renderApp(route)
  await fillLogin('alice@example.com', SEED_PASSWORD)
}

function overrideAuth(path: 'login' | 'register', response: () => Response) {
  server.use(http.post(`${API_BASE_URL}/api/auth/${path}`, response))
}

const errorBody = (status: number, message: string, fieldErrors?: Record<string, string>) => ({
  timestamp: '',
  status,
  error: '',
  message,
  path: '/api/auth/register',
  ...(fieldErrors ? { fieldErrors } : {}),
})

describe('Login', () => {
  it('checks the form before sending: required fields, then email format, and focuses the first problem', async () => {
    renderApp('/login')

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAccessibleDescription('This field is required')
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('This field is required')
    expect(email).toHaveFocus()

    await userEvent.type(email, 'alice')
    expect(email).not.toHaveAccessibleDescription() // the error clears while typing
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(email).toHaveAccessibleDescription('Enter a valid email address')
    expect(tokenStore.get()).toBeNull()
  })

  it('shows the API message for a wrong password and stays on the page', async () => {
    renderApp('/login')

    await fillLogin('alice@example.com', 'wrong-password')

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in failedInvalid email or password')
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(tokenStore.get()).toBeNull()
  })

  it('signs in and opens the page the user asked for before signing in', async () => {
    renderApp('/profile')
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()

    await fillLogin('  Alice@Example.com ', SEED_PASSWORD)

    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument()
    expect(await screen.findByText('Alice Owner')).toBeInTheDocument()
    expect(tokenStore.get()).not.toBeNull()
  })

  it('goes to the projects list when no page was asked for', async () => {
    await signInAsAlice()

    expect(await screen.findByRole('heading', { name: 'My projects' })).toBeInTheDocument()
  })

  it('says how long to wait after too many attempts', async () => {
    overrideAuth('login', () =>
      HttpResponse.json(errorBody(429, 'Too many requests, please try again later'), {
        status: 429,
        headers: { 'Retry-After': '30' },
      }),
    )
    renderApp('/login')

    await fillLogin('alice@example.com', SEED_PASSWORD)

    expect(await screen.findByRole('alert')).toHaveTextContent('Please wait 30 seconds and try again.')
  })

  it('explains an expired session after the API rejects the token', async () => {
    await signInAsAlice()
    await screen.findByRole('heading', { name: 'My projects' })
    // The account disappears on the server, so the next request gets 401.
    db.users = db.users.filter((user) => user.id !== SEED_IDS.alice)

    await userEvent.click(screen.getByRole('link', { name: 'Profile' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Your session has ended. Please sign in again.')
    expect(tokenStore.get()).toBeNull()
  })
})

describe('Register', () => {
  async function fillRegister(name: string, email: string, password: string) {
    if (name) await userEvent.type(screen.getByLabelText('Name'), name)
    if (email) await userEvent.type(screen.getByLabelText('Email'), email)
    if (password) await userEvent.type(screen.getByLabelText('Password'), password)
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  }

  it('checks the same limits as the backend before sending', async () => {
    renderApp('/register')

    await fillRegister('', 'dana@example', 'short')

    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('This field is required')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address')
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('8 to 72 characters. Use at least 8 characters')
    expect(screen.getByLabelText('Name')).toHaveFocus()
  })

  it('creates the account, signs in and welcomes the new user', async () => {
    renderApp('/register')

    await fillRegister('Dana Lee', 'dana@example.com', 'long-enough')

    expect(await screen.findByRole('heading', { name: 'My projects' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Notifications' })).toHaveTextContent('Welcome, Dana Lee! Your account is ready.')
    expect(db.users.some((user) => user.email === 'dana@example.com')).toBe(true)
  })

  it('shows "Email is already registered" under the email field and focuses it', async () => {
    renderApp('/register')

    await fillRegister('Alice Again', 'alice@example.com', 'long-enough')

    const email = screen.getByLabelText('Email')
    await waitFor(() => expect(email).toHaveAccessibleDescription('Email is already registered'))
    expect(email).toHaveFocus()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the server’s field errors in plain words under each field', async () => {
    overrideAuth('register', () =>
      HttpResponse.json(errorBody(400, 'Validation failed', { name: 'size must be between 0 and 100' }), { status: 400 }),
    )
    renderApp('/register')

    await fillRegister('Dana', 'dana@example.com', 'long-enough')

    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Use at most 100 characters'))
  })

  it('sends the user to sign in when the account was created but the automatic sign-in failed', async () => {
    overrideAuth('login', () => HttpResponse.json(errorBody(429, 'Too many requests'), { status: 429 }))
    renderApp('/register')

    await fillRegister('Dana Lee', 'dana@example.com', 'long-enough')

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Account created')
    expect(screen.getByLabelText('Email')).toHaveValue('dana@example.com')
  })
})

describe('Profile', () => {
  it('shows the current user and logs out', async () => {
    await signInAsAlice('/profile')

    const account = await screen.findByRole('region', { name: 'Your account' })
    await within(account).findByText('Alice Owner')
    expect(account).toHaveTextContent('alice@example.com')
    expect(account).toHaveTextContent(/Member since\w{3} \d{1,2}, \d{4}/)

    await userEvent.click(within(account).getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Notifications' })).toHaveTextContent('You have been logged out.')
    expect(tokenStore.get()).toBeNull()
    // Protected pages are closed again, and no "session ended" message for a normal logout.
    expect(screen.queryByText('Your session has ended. Please sign in again.')).not.toBeInTheDocument()
  })

  it('starts at the projects list when signing in again after logging out', async () => {
    await signInAsAlice('/profile')
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))
    await screen.findByRole('heading', { name: 'Sign in' })

    await fillLogin('alice@example.com', SEED_PASSWORD)

    expect(await screen.findByRole('heading', { name: 'My projects' })).toBeInTheDocument()
  })

  it('sends signed-in users who open the login or register page to their projects', async () => {
    function GoTo({ to }: { to: string }) {
      const navigate = useNavigate()
      return <button onClick={() => navigate(to)}>go to {to}</button>
    }
    renderWithProviders(
      <>
        <App />
        <GoTo to="/login" />
        <GoTo to="/register" />
      </>,
      '/login',
    )
    await fillLogin('alice@example.com', SEED_PASSWORD)
    await screen.findByRole('heading', { name: 'My projects' })

    for (const page of ['/login', '/register']) {
      await userEvent.click(screen.getByRole('button', { name: `go to ${page}` }))
      expect(screen.getByRole('heading', { name: 'My projects' })).toBeInTheDocument()
    }
  })
})
