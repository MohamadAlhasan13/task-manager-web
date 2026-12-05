/**
 * The single in-memory copy of the JWT that the API client reads on every request.
 *
 * It is a plain module variable rather than React state on purpose: `AuthProvider` updates it
 * synchronously inside `signIn`/`signOut`, so a request made right after signing in (in the
 * same event handler, or in a child component's effect) already carries the token. React
 * state, or a `useEffect` that copies it, would only change after the next render/commit.
 *
 * It is never written to localStorage, sessionStorage or cookies (spec section 11): a page
 * reload starts signed out.
 */
let currentToken: string | null = null

export const tokenStore = {
  get(): string | null {
    return currentToken
  },
  set(token: string | null): void {
    currentToken = token
  },
}
