import { useQuery } from '@tanstack/react-query'
import { authApi } from '../api/endpoints'
import { queryKeys } from '../api/queryKeys'
import { useAuth } from '../auth/useAuth'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { useToast } from '../components/toast/useToast'
import { Button, Card, PageHeader, Spinner } from '../components/ui'
import { formatDate } from '../utils/format'
import styles from './ProfilePage.module.css'

/** Screen 6: the signed-in user's details (GET /api/users/me) and logout. */
export function ProfilePage() {
  const { signOut } = useAuth()
  const toast = useToast()
  const me = useQuery({ queryKey: queryKeys.me, queryFn: authApi.me })

  function logOut() {
    signOut()
    toast.show('You have been logged out.', 'info')
  }

  return (
    <>
      <PageHeader title="Profile" />
      <Card title="Your account">
        {me.isPending && <Spinner label="Loading your profile…" showLabel />}
        {me.isError && <ApiErrorBanner error={me.error} onRetry={() => void me.refetch()} />}
        {me.data && (
          <dl className={styles.details}>
            <dt>Name</dt>
            <dd>{me.data.name}</dd>
            <dt>Email</dt>
            <dd>{me.data.email}</dd>
            <dt>Member since</dt>
            <dd>{formatDate(me.data.createdAt)}</dd>
          </dl>
        )}
        <Button variant="secondary" onClick={logOut}>
          Log out
        </Button>
      </Card>
    </>
  )
}
