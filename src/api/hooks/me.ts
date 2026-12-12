import { useQuery } from '@tanstack/react-query'
import { authApi } from '../endpoints'
import { queryKeys } from '../queryKeys'

/** The signed-in user (GET /api/users/me): Profile, and "is this my task?" checks. */
export function useMe() {
  return useQuery({ queryKey: queryKeys.me, queryFn: authApi.me })
}
