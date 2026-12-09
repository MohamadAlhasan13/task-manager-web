import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from './client'
import { tokenStore } from './tokenStore'

export interface QueryClientOptions {
  /** Called when a signed-in request gets 401: the token expired or is no longer valid. */
  onUnauthorized: () => void
  /** Retry failed reads (network errors and 5xx only). Off in tests. */
  retry?: boolean
}

/** Only problems that may go away by themselves are retried; 4xx answers never change on retry. */
function isTransient(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500)
}

/**
 * The app's data cache. Shared rules:
 *  - a 401 on any request made while signed in signs the user out (the login page then shows why);
 *  - reads retry once on network or server errors, never on 4xx;
 *  - data counts as fresh for 30 seconds, and is not refetched just because the window got focus.
 */
export function createQueryClient({ onUnauthorized, retry = true }: QueryClientOptions): QueryClient {
  const handleError = (error: unknown) => {
    // Login itself answers 401 for a wrong password while signed out: that is not an expired session.
    if (error instanceof ApiError && error.status === 401 && tokenStore.get() !== null) {
      onUnauthorized()
    }
  }

  return new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => retry && failureCount < 1 && isTransient(error),
      },
      mutations: { retry: false },
    },
  })
}
