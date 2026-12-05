import { createContext } from 'react'

export interface AuthState {
  token: string | null
  isAuthenticated: boolean
  /** Phase 2 will call this after POST /api/auth/login succeeds. */
  signIn: (token: string) => void
  signOut: () => void
}

export const AuthContext = createContext<AuthState | null>(null)
