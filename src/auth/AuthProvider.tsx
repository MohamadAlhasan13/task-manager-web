import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { setTokenProvider } from '../api/client'
import { AuthContext, type AuthState } from './authContext'

/**
 * Keeps the JWT in memory only (spec section 11): it is never written to
 * localStorage or cookies, so reloading the page requires logging in again.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null)

  useEffect(() => {
    setTokenProvider(() => token)
  }, [token])

  const value = useMemo<AuthState>(
    () => ({
      token,
      isAuthenticated: token !== null,
      signIn: setToken,
      signOut: () => setToken(null),
    }),
    [token],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
