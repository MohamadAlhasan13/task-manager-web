import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiStatus } from '../components/ApiStatus'

export function LoginPage() {
  const [notice, setNotice] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Phase 2/4: call POST /api/auth/login, then signIn(token) and redirect.
    setNotice('Login is connected to the API in Phase 2.')
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <h1 id="login-title">Sign in</h1>
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />

          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />

          <button type="submit">Sign in</button>
        </form>
        {notice && <p role="alert" className="notice">{notice}</p>}
        <p>
          No account? <Link to="/register">Create one</Link>
        </p>
        <ApiStatus />
      </section>
    </main>
  )
}
