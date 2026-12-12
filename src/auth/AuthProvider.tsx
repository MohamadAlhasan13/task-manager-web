import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { tokenStore } from '../api/tokenStore'
import { AuthContext, type AuthState, type SignOutReason } from './authContext'

/**
 * Keeps the JWT in memory only (spec section 11): it is never written to
 * localStorage or cookies, so reloading the page requires logging in again.
 *
 * `token` (React state) drives re-rendering, e.g. ProtectedRoute. `tokenStore` is what the
 * API client reads, and it is updated synchronously in signIn/signOut so it is never behind
 * the UI.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)
  const [signOutReason, setSignOutReason] = useState<SignOutReason | null>(null)

  const signIn = useCallback((newToken: string) => {
    tokenStore.set(newToken)
    setToken(newToken)
    setSignOutReason(null)
  }, [])

  // Only the literal 'expired' counts, so `onClick={signOut}` (which passes an event) is a normal logout.
  const signOut = useCallback((reason?: SignOutReason) => {
    tokenStore.set(null)
    setToken(null)
    setSignOutReason(reason === 'expired' ? 'expired' : 'user')
  }, [])

  // Never leave a token behind once the provider is gone. (No reset on mount: child
  // effects run before this one, and a reset there could wipe a token they just set.)
  useEffect(() => () => tokenStore.set(null), [])

  const value = useMemo<AuthState>(
    () => ({ token, isAuthenticated: token !== null, signOutReason, signIn, signOut }),
    [token, signOutReason, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
