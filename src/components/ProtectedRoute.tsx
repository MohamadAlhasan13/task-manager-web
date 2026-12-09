import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'

/** Sends unauthenticated users to /login. The backend still enforces every permission. */
export function ProtectedRoute() {
  const { isAuthenticated, signOutReason } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    // Remember the page so sign-in can return to it, except after a deliberate logout:
    // then the next sign-in starts at the projects list.
    const state = signOutReason === 'user' ? undefined : { from: location.pathname + location.search }
    return <Navigate to="/login" replace state={state} />
  }
  return <Outlet />
}
