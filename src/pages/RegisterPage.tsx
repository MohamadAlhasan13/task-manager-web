import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

export function RegisterPage() {
  const [notice, setNotice] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Phase 2/4: call POST /api/auth/register and show field errors from ApiError.fieldErrors.
    setNotice('Registration is connected to the API in Phase 2.')
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <h1 id="register-title">Create account</h1>
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="name">Name</label>
          <input id="name" name="name" autoComplete="name" required />

          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />

          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required />

          <button type="submit">Create account</button>
        </form>
        {notice && <p role="alert" className="notice">{notice}</p>}
        <p>
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  )
}
