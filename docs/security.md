# Frontend security notes

**Team lead review, Phase 3:** "Document the remaining Production Security concerns and address them before Deployment."

This page lists what the frontend already does, what must be done when it is deployed, and the risks accepted for V1. The backend's list, which includes the shared deployment rule, is in [task-manager-api/docs/security-checklist.md](https://github.com/MohamadAlhasan13/task-manager-api/blob/develop/docs/security-checklist.md).

**Rule:** nothing is deployed (Phase 6) until every item in [Before deployment](#2-before-deployment-phase-6) is ticked.

Last updated: 2026-12-12.

## 1. Done in the code

| Area | What | Where |
|---|---|---|
| Token storage | The access token is kept **in memory only**: never in `localStorage`, `sessionStorage` or cookies. Other tabs and saved files can't read it, and it is gone when the page closes | `api/tokenStore.ts`, spec section 11 |
| Expired or revoked token | Any 401 signs the user out at once and explains why | `auth/AuthProvider.tsx` |
| Return path after login | Only paths inside this app are accepted, so a crafted link can't send the user to another site after login | `auth/redirect.ts` (7 tests) |
| Rendering user text | React escapes all text. The code has no `dangerouslySetInnerHTML`, `innerHTML` or `eval`, so task titles, descriptions and comments can't run as code | Checked in this review |
| Secrets | No secrets in the frontend. `VITE_*` values are public by design and hold only the API's address; every `.env*` file except `.env.example` is git-ignored | `.env.example`, README |
| Mock API | Never in a production build. CI fails the build if MSW's worker or any mock marker (made-up token prefix, seed accounts) is in `dist/` | `scripts/check-no-mock.mjs` |
| Lost updates | Every change sends the `version` it last saw (required by the API, D-44), and the types make it impossible to forget | `api/types.ts` |
| Rate limit message | After a 429 the user sees "try again in N seconds", read from `Retry-After` (needs the backend's CORS fix, D-45) | `api/client.ts`, `api/errors.ts` |
| Dependencies | `npm audit` must report no high or critical issue in production dependencies, or CI fails; Dependabot opens weekly update PRs for npm and GitHub Actions | `ci.yml`, `.github/dependabot.yml` |

## 2. Before deployment (Phase 6)

| # | Concern | What to do | How to check |
|---|---|---|---|
| F1 | Token or page sent in clear text | Serve the frontend **only over HTTPS**, with HTTP redirected, and `Strict-Transport-Security: max-age=31536000` | `curl -I http://<site>` redirects; HTTPS response has HSTS |
| F2 | A script injected through a bug or a compromised package could read the in-memory token | Send the **Content-Security-Policy** below from the host. It was tested against the production build: the app works under it with no `'unsafe-inline'`, and a request to an unlisted API address was blocked | Browser console shows no CSP errors; the header is on every page |
| F3 | Clickjacking: the app framed by another site | `frame-ancestors 'none'` (in the CSP) | `curl -I` shows it |
| F4 | Wrong API address, or the dev mock answering | Build with `VITE_API_URL` set to the deployed API's HTTPS address; the mock is already excluded (CI check) | Login page shows **API connected** |
| F5 | Old cached app after a security fix | `index.html` with `Cache-Control: no-cache`; files in `/assets/` (names include a content hash) with `Cache-Control: public, max-age=31536000, immutable` | Reload after a deploy loads the new version |
| F6 | Single-page routes return 404 on reload | Host rewrites unknown paths to `index.html` (not a security issue, but needed for the app to work) | Reloading `/projects` works |

**Headers for the frontend host**, with `https://api.example.com` replaced by the real API address:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api.example.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
Strict-Transport-Security: max-age=31536000
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

How the policy was tested: the production build was served by `vite preview` with these headers, and checked in the browser.
- The page rendered fully styled.
- It loaded exactly one script file and no inline styles.
- The console showed no script or style violations.
- With `connect-src` deliberately set to a different API port, the API call was blocked. This shows the API address in `connect-src` must match `VITE_API_URL` exactly.

## 3. Accepted for V1 (revisit later)

| Concern | Why it's acceptable now | Later fix |
|---|---|---|
| Reloading the page logs the user out (token in memory only) | The safer choice the spec asks for; tokens last 60 minutes anyway | Refresh token in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie set by the API |
| Logging out doesn't invalidate the token on the server | The token disappears from the page; it can't be reused unless it was stolen before, and it expires within 60 minutes | Server-side revocation (backend list, section 3) |
| No real screen reader or axe-core run yet | Accessibility, not security; listed in [accessibility.md](accessibility.md) | Phase 4 end-to-end tests |
