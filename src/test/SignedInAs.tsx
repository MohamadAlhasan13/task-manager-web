import { useLayoutEffect, type ReactNode } from 'react'
import { useAuth } from '../auth/useAuth'
import { tokenFor } from '../mocks/handlers'

/** Test helper: signs in with the mock's token for `userId` before rendering its children. */
export function SignedInAs({ userId, children }: { userId: string; children: ReactNode }) {
  const { isAuthenticated, signIn } = useAuth()
  // Only on mount: a sign-out later in the test must stay signed out.
  useLayoutEffect(() => {
    if (!isAuthenticated) signIn(tokenFor(userId))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return isAuthenticated ? children : null
}
