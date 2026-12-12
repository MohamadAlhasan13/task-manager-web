import { createContext } from 'react'

/** Why the user was signed out: they chose to, or the API rejected the token (401). */
export type SignOutReason = 'user' | 'expired'

export interface AuthState {
  token: string | null
  isAuthenticated: boolean
  /** "expired" after a 401 signed the user out, so the login page can say why. Cleared on signIn. */
  signOutReason: SignOutReason | null
  /** Called after POST /api/auth/login succeeds. */
  signIn: (token: string) => void
  signOut: (reason?: SignOutReason) => void
}

export const AuthContext = createContext<AuthState | null>(null)
