import { useMutation } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { authApi } from '../api/endpoints'
import type { RegisterRequest } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { ApiErrorBanner } from '../components/ApiErrorBanner'
import { AuthLayout } from '../components/AuthLayout'
import { useToast } from '../components/toast/useToast'
import { Button, TextField } from '../components/ui'
import { focusFirstError, hasErrors, rules, serverFieldErrors, validate, type FieldErrors } from '../forms/validation'

type Field = keyof RegisterRequest

/** Same limits as the backend's RegisterRequest. */
const schema = {
  name: [rules.required(), rules.maxLength(100)],
  email: [rules.required(), rules.email(), rules.maxLength(254)],
  password: [rules.required(), rules.minLength(8), rules.maxLength(72)],
}

/** Registration worked but the automatic sign-in didn't (for example a 429). */
class AccountCreatedError extends Error {
  readonly email: string

  constructor(email: string) {
    super('Account created, sign-in failed')
    this.email = email
  }
}

/** 409 "Email is already registered" belongs under the email field, not in a banner. */
function errorsFrom(error: unknown): FieldErrors<Field> {
  if (error instanceof ApiError && error.status === 409) {
    return { email: error.body?.message ?? 'Email is already registered' }
  }
  return serverFieldErrors(error)
}

/**
 * Creates the account, then signs the new user straight in (register returns no token),
 * so they land on their (empty) projects list.
 */
export function RegisterPage() {
  const { isAuthenticated, signIn } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<RegisterRequest>({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState<FieldErrors<Field>>({})

  const register = useMutation({
    mutationFn: async (request: RegisterRequest) => {
      await authApi.register(request)
      try {
        return await authApi.login({ email: request.email, password: request.password })
      } catch {
        // The account exists now; sending the form again would only say "already registered".
        throw new AccountCreatedError(request.email)
      }
    },
    onSuccess: (response) => {
      signIn(response.accessToken)
      toast.show(`Welcome, ${response.user.name}! Your account is ready.`)
      navigate('/projects', { replace: true })
    },
    onError: (error) => {
      if (error instanceof AccountCreatedError) {
        navigate('/login', { replace: true, state: { registeredEmail: error.email } })
        return
      }
      const fieldErrors = errorsFrom(error)
      setErrors(fieldErrors)
      focusFirstError(formRef.current, fieldErrors)
    },
  })

  if (isAuthenticated && !register.isPending) {
    return <Navigate to="/projects" replace />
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
    register.mutate({ name: values.name.trim(), email: values.email.trim(), password: values.password })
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
      {register.isError && !hasErrors(errorsFrom(register.error)) && <ApiErrorBanner error={register.error} />}

      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          required
          maxLength={100}
          value={values.name}
          error={errors.name}
          onChange={(event) => update('name', event.target.value)}
        />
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
          autoComplete="new-password"
          hint="8 to 72 characters."
          required
          value={values.password}
          error={errors.password}
          onChange={(event) => update('password', event.target.value)}
        />
        <Button type="submit" fullWidth loading={register.isPending}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
