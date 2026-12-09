import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { renderWithProviders } from './test/renderWithProviders'

function mockHealth(ok: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      ok
        ? Promise.resolve(new Response(JSON.stringify({ status: 'UP', timestamp: '' }), { status: 200 }))
        : Promise.reject(new TypeError('Failed to fetch')),
    ),
  )
}

describe('App routing', () => {
  it('redirects a signed-out user from a protected page to the login page', async () => {
    mockHealth(true)
    renderWithProviders(<App />, '/projects')

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(await screen.findByText('API connected')).toBeInTheDocument()
  })

  it('shows when the API cannot be reached', async () => {
    mockHealth(false)
    renderWithProviders(<App />, '/login')

    expect(await screen.findByText('API unreachable')).toBeInTheDocument()
  })

  it('has labelled login inputs and gives feedback on submit', async () => {
    mockHealth(true)
    renderWithProviders(<App />, '/login')

    await userEvent.type(screen.getByLabelText('Email'), 'a@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(screen.getByRole('alert')).toHaveTextContent('auth screens step')
  })

  it('navigates from login to registration', async () => {
    mockHealth(true)
    renderWithProviders(<App />, '/login')

    await userEvent.click(screen.getByRole('link', { name: 'Create one' }))

    expect(screen.getByRole('heading', { name: 'Create account' })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown URLs', () => {
    renderWithProviders(<App />, '/no-such-page')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('serves the component catalogue at /dev/ui in development', async () => {
    renderWithProviders(<App />, '/dev/ui')

    expect(await screen.findByRole('heading', { level: 1, name: 'UI components' })).toBeInTheDocument()
  })
})
