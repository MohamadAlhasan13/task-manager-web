import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { QueryProvider } from '../api/QueryProvider'
import { AuthProvider } from '../auth/AuthProvider'
import { ToastProvider } from '../components/toast/ToastProvider'

/**
 * Renders a component with the router, auth context, data cache and toasts, starting at `route`.
 * The data cache is the app's real one (a 401 signs out), just without retries, so failures show at once.
 */
export function renderWithProviders(ui: ReactElement, route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <QueryProvider retry={false}>
          <ToastProvider>{ui}</ToastProvider>
        </QueryProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}
