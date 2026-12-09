import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AuthLayout } from '../components/AuthLayout'
import { Button, ErrorBanner, TextField } from '../components/ui'

export function RegisterPage() {
  const [notice, setNotice] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Phase 3 branch feature/auth-screens: call POST /api/auth/register and show ApiError.fieldErrors.
    setNotice('Registration is connected in the auth screens step of Phase 3.')
  }

  return (
    <AuthLayout
      title="Create account"
      footer={
        <p>
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      }
    >
      {notice && <ErrorBanner tone="warning" message={notice} />}
      <form onSubmit={handleSubmit} noValidate>
        <TextField label="Name" name="name" autoComplete="name" required />
        <TextField label="Email" name="email" type="email" autoComplete="email" required />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          required
        />
        <Button type="submit" fullWidth>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
