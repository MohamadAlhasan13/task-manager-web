import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiStatus } from '../components/ApiStatus'
import { AuthLayout } from '../components/AuthLayout'
import { Button, ErrorBanner, TextField } from '../components/ui'

export function LoginPage() {
  const [notice, setNotice] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Phase 3 branch feature/auth-screens: call POST /api/auth/login, then signIn(token) and redirect.
    setNotice('Sign-in is connected in the auth screens step of Phase 3.')
  }

  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          <p>
            No account? <Link to="/register">Create one</Link>
          </p>
          <ApiStatus />
        </>
      }
    >
      {notice && <ErrorBanner tone="warning" message={notice} />}
      <form onSubmit={handleSubmit} noValidate>
        <TextField label="Email" name="email" type="email" autoComplete="email" required />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" fullWidth>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
