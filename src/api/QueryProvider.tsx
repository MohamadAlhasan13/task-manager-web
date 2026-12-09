import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/useAuth'
import { createQueryClient } from './queryClient'

interface QueryProviderProps {
  children: ReactNode
  /** Retry failed reads on network and server errors. Tests turn it off. */
  retry?: boolean
}

/**
 * Provides the data cache and connects it to sign-in state: a 401 signs the user out with
 * reason "expired", and signing out empties the cache so the next user never sees old data.
 * Must be inside <AuthProvider>.
 */
export function QueryProvider({ children, retry = true }: QueryProviderProps) {
  const { isAuthenticated, signOut } = useAuth()
  // signOut is stable for the provider's lifetime (AuthProvider test "keeps signIn/signOut stable").
  const [queryClient] = useState(() => createQueryClient({ onUnauthorized: () => signOut('expired'), retry }))

  useEffect(() => {
    if (!isAuthenticated) queryClient.clear()
  }, [isAuthenticated, queryClient])

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
