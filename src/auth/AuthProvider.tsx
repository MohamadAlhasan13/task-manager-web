import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { tokenStore } from '../api/tokenStore'
import { AuthContext, type AuthState } from './authContext'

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

  const signIn = useCallback((newToken: string) => {
    tokenStore.set(newToken)
    setToken(newToken)
  }, [])

  const signOut = useCallback(() => {
    tokenStore.set(null)
    setToken(null)
  }, [])

  // Never leave a token behind once the provider is gone. (No reset on mount: child
  // effects run before this one, and a reset there could wipe a token they just set.)
  useEffect(() => () => tokenStore.set(null), [])

  const value = useMemo<AuthState>(
    () => ({ token, isAuthenticated: token !== null, signIn, signOut }),
    [token, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
