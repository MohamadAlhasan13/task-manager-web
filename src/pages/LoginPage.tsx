import { useMutation } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { authApi } from '../api/endpoints'
import type { LoginRequest } from '../api/types'
import { redirectTarget } from '../auth/redirect'
import { useAuth } from '../auth/useAuth'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { ApiStatus } from '../components/ApiStatus'
import { AuthLayout } from '../components/AuthLayout'
import { Button, ErrorBanner, TextField } from '../components/ui'
import { focusFirstError, hasErrors, rules, serverFieldErrors, validate, type FieldErrors } from '../forms/validation'

type Field = keyof LoginRequest

const schema = {
  email: [rules.required(), rules.email()],
  password: [rules.required()],
}

export function LoginPage() {
  const { isAuthenticated, signIn, signOutReason } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<LoginRequest>(() => ({
    email: (location.state as { registeredEmail?: string } | null)?.registeredEmail ?? '',
    password: '',
  }))
  const [errors, setErrors] = useState<FieldErrors<Field>>({})

  const login = useMutation({
    mutationFn: authApi.login,
    onSuccess: (response) => {
      signIn(response.accessToken)
      navigate(redirectTarget(location.state), { replace: true })
    },
    onError: (error) => {
      const fieldErrors = serverFieldErrors(error)
      setErrors(fieldErrors)
      focusFirstError(formRef.current, fieldErrors)
    },
  })

  // Already signed in (for example the back button after login): nothing to do here.
  if (isAuthenticated && !login.isPending) {
    return <Navigate to={redirectTarget(location.state)} replace />
  }

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validate(values, schema)
    setErrors(found)
    if (hasErrors(found)) {
      focusFirstError(formRef.current, found)
      return
    }
    login.mutate({ email: values.email.trim(), password: values.password })
  }

  const showExpired = signOutReason === 'expired' && !login.isError
  // Set by the register page when the account was created but the automatic sign-in failed.
  const registeredEmail = (location.state as { registeredEmail?: string } | null)?.registeredEmail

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
      {registeredEmail && !login.isError && (
        <ErrorBanner tone="warning" title="Account created" message="Please sign in with your new account." />
      )}
      {showExpired && (
        <ErrorBanner tone="warning" title="Signed out" message="Your session has ended. Please sign in again." />
      )}
      {login.isError && !hasErrors(serverFieldErrors(login.error)) && <ApiErrorBanner error={login.error} />}

      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={values.email}
          error={errors.email}
          onChange={(event) => update('email', event.target.value)}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={values.password}
          error={errors.password}
          onChange={(event) => update('password', event.target.value)}
        />
        <Button type="submit" fullWidth loading={login.isPending}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
