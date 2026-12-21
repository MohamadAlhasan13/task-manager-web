# Task Manager Web

[![CI](https://github.com/MohamadAlhasan13/task-manager-web/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/MohamadAlhasan13/task-manager-web/actions/workflows/ci.yml)

React frontend for the Task Management System training project.

**Status:** Phase 4 (integration) done, waiting for the team lead's review. The six screens run against the real Spring Boot API and PostgreSQL: 226 unit and screen tests, 11 end-to-end tests against the real API in CI, and axe-core accessibility checks with no violations. Results: [docs/test-results.md](docs/test-results.md) · Accessibility: [docs/accessibility.md](docs/accessibility.md) · Permissions: [table](https://github.com/MohamadAlhasan13/task-manager-api/blob/develop/docs/design/10-permissions.md).

| Phase | Status |
|---|---|
| 1. Planning (design documents, starter projects) | ✅ Approved |
| 2. Backend ([task-manager-api](https://github.com/MohamadAlhasan13/task-manager-api)) | ✅ Approved |
| 3. Frontend: the screens, built against the backend API contract | ✅ Approved (review notes done) |
| 4. Integration: connect the screens to the API, end-to-end tests | ✅ Done, waiting for review |

## Screenshots
Mock data, signed in as Alice (owner of "Website redesign"). All 20 screenshots (desktop and phone) are in [docs/screenshots](docs/screenshots/).

| Project tasks (list) | Board | Task |
|---|---|---|
| ![Task list with filters](docs/screenshots/desktop-04-project-tasks-list.png) | ![Board view](docs/screenshots/desktop-05-project-tasks-board.png) | ![Task page with comments](docs/screenshots/desktop-07-task-detail.png) |

| Dashboard | Projects | Phone: task list |
|---|---|---|
| ![Dashboard](docs/screenshots/desktop-09-dashboard.png) | ![Projects list](docs/screenshots/desktop-03-projects.png) | ![Task cards on a phone](docs/screenshots/mobile-04-project-tasks-list.png) |

## Stack
React 19, TypeScript 5.9 (strict), Vite 8, React Router, TanStack Query (data loading and caching), MSW (mock API for development and tests), Vitest, Testing Library, Playwright and axe-core (end-to-end and accessibility tests against the real API), oxlint.

## Structure (`src/`)
| Folder | Purpose |
|---|---|
| `api/` | The backend API contract. `types.ts`: every request and response type. `endpoints.ts`: one function per endpoint (`authApi`, `projectsApi`, `membersApi`, `tasksApi`, `commentsApi`). `client.ts`: `fetch` wrapper that adds the JWT and turns errors into `ApiError`. `errors.ts`: what each error means to the user. `queryClient.ts` / `QueryProvider.tsx`: the data cache. `queryKeys.ts`: cache keys. `hooks/`: data hooks per resource (`useProjects`, `useAddMember`, `useTaskList`, `useChangeTaskStatus`, ...) that refresh exactly what a change affects |
| `mocks/` | Mock API (MSW) with seed data, used in development and by every unit and screen test (not the end-to-end tests). Never part of production builds |
| `auth/` | `AuthProvider` keeps the token **in memory only** (spec section 11); `useAuth` hook. `signIn`/`signOut` update `api/tokenStore` synchronously, so the very next request already has (or no longer has) the token |
| `components/ui/` | Design system components (see below). Pages import from `components/ui` instead of styling raw elements |
| `components/toast/` | `ToastProvider` + `useToast()` for short confirmation messages |
| `components/` | App pieces: `AppLayout` (signed-in shell), `AuthLayout` (signed-out card), `ProtectedRoute`, `ApiStatus`, `ApiErrorBanner` |
| `styles/` | `tokens.css` (colours, spacing, type, radii, shadows), `global.css` (base element styles) and `tokens.test.ts` (WCAG contrast of every colour pair in use) |
| `pages/` | Screens: Login, Register, Projects, Project detail, Task detail, Dashboard, Profile |
| `features/` | Pieces of one feature used by several pages, for example `features/projects`: `ProjectFormDialog` (new/edit, sends `version`) and `MembersDialog`; `features/tasks`: filter bar, list, board, status control, `TaskFormDialog` (new/edit, sends `version`) and `TaskComments`, with `useTaskFilters` (filters, sort, page and view in the URL) and `permissions.ts` (who may change what, mirroring the API) |
| `forms/` | `validation.ts`: client-side rules that mirror the backend's limits, plain-word versions of the backend's field messages, and focus on the first invalid field |
| `utils/` | `format.ts`: date formatting (due dates read in UTC, so they never shift a day) |
| `test/` | Test setup and `renderWithProviders` helper |

## Design system
Every page is built from the same pieces, so spacing, colours and behaviour stay consistent.

- **Tokens** (`src/styles/tokens.css`): the only place raw colours and sizes appear. Text meets WCAG AA contrast (4.5:1), and control borders and the focus ring meet 3:1; `tokens.test.ts` checks every pair in CI.
- **Styling:** CSS Modules next to each component (`Button.module.css`), so class names never clash. No UI library.
- **Components** (`src/components/ui`):

| Component | Use |
|---|---|
| `Button`, `ButtonLink` | Actions and button-style links. Variants `primary`, `secondary`, `danger`, `ghost`; `loading` shows a spinner and blocks double submits |
| `TextField`, `TextArea`, `Select` | Labelled form controls. `error` and `hint` are linked with `aria-describedby`; `error` sets `aria-invalid` |
| `Dialog` | Modal with focus trap, Escape to close, scroll lock and focus return. Becomes a bottom sheet under 600px |
| `ConfirmDialog` | Asks before delete or archive. Focus starts on Cancel |
| `Card`, `PageHeader`, `EmptyState` | Page structure: boxed sections, the page title area, and empty lists with a next step |
| `Badge` | Status, priority and role labels; the text carries the meaning, colour is a second hint |
| `ErrorBanner`, `Spinner`, toasts | Loading, error (with retry) and success feedback, announced to screen readers |
| `Pagination` | Previous/Next for the API's zero-based `PageResponse` |

- **Layout:** sticky header with a skip link. Under 600px the navigation folds behind a Menu button.
- **Catalogue:** in development, open http://localhost:5173/dev/ui to see and try every component. The route is not part of production builds.

## Routes
| Path | Screen | Access |
|---|---|---|
| `/login`, `/register` | Login / Registration | Public |
| `/projects` | Projects list | Signed in |
| `/projects/:projectId` | Project detail (tasks) | Signed in |
| `/projects/:projectId/dashboard` | Dashboard | Signed in |
| `/tasks/:taskId` | Task detail | Signed in |
| `/profile` | Profile + logout | Signed in |
| `/dev/ui` | Component catalogue | Development only |

## API contract and mock API
Phase 3 built the screens against the backend's API contract (`task-manager-api/docs/design/05-api-outline.md`), without the backend running. Phase 4 connects the real API (see [Running against the real API](#running-against-the-real-api)).

- **Contract:** `src/api/types.ts` and `src/api/endpoints.ts` mirror every endpoint, including `version` for optimistic locking and the zero-based `PageResponse`. Screens never build URLs themselves.
- **Mock API:** in development, [MSW](https://mswjs.io) answers every `/api` request inside the browser. Its handlers (`src/mocks/handlers.ts`) follow the backend's rules, in the same order and with the same messages:
  - 401 without a valid token.
  - 404 for a missing item or a non-member.
  - Then 409 for an archived project, then 403 for owner-only actions.
  - 400 with `fieldErrors`.
  - 409 for a stale `version`.
  - 429 after 20 login or register attempts in a minute.
- **Contract tests:** `src/mocks/mockApi.test.ts` pins these rules. Every component test runs against the same mock.
- **Seed accounts** (password `password123` for all). The mock starts with them; for the real backend, `npm run seed:demo` creates the same accounts and projects:

| Email | Role in the seed data |
|---|---|
| `alice@example.com` | Owner of "Website redesign" (25 tasks) and the archived "Old intranet" (she can restore it); member of "Mobile app" |
| `bob@example.com` | Member of "Website redesign"; owner of "Mobile app" |
| `carol@example.com` | Outsider: owns only "Carol's notes", gets 404 for the others |

- In the browser console, `__mockApi.resetDb()` puts the seed data back and `__mockApi.db` shows it. A page reload also resets it.
- **Shared error handling:**
  - Any 401 while signed in signs the user out with reason `expired`, so the login page can say why. Signing out empties the data cache.
  - `ApiErrorBanner` shows every other error the same way: Reload for a stale version, the wait time for a 429, no details for a 500.
  - Forms show `fieldErrors` next to their fields.

## Running locally
1. Install dependencies: `npm install`
2. Start the dev server: `npm run dev`, then open http://localhost:5173. The mock API answers, so no backend is needed. The login page shows **Mock API (development data)**.
3. To use the real backend instead, see the next section.

## Running against the real API
The whole stack on one machine: a local Supabase database, the Spring Boot API, and this dev server talking to it.

1. **Database and API** (in `task-manager-api`, see its README): start Docker Desktop, then
   ```
   npx supabase start
   ./mvnw spring-boot:run
   ```
   Supabase Studio at http://localhost:54323 shows the tables and their rows.
   The API listens on `http://localhost:8080`. If that port is taken, start it on another one (PowerShell: `$env:PORT=8081; ./mvnw spring-boot:run`).
2. **API address:** if the API isn't on port 8080, copy `.env.example` to `.env.local` and set `VITE_API_URL`, for example `VITE_API_URL=http://localhost:8081`.
3. **Demo data** (optional): `npm run seed:demo` creates the three seed accounts above, the four projects, the Website tasks and two comments, all through the API. Pass the address if it isn't 8081: `npm run seed:demo -- http://localhost:8080`. Running it again changes nothing. It only accepts a backend on this machine, so the demo password can't reach a shared database. To start over, run `npx supabase db reset` in `task-manager-api` and start the API again.
4. **Frontend:** `npm run dev:api`, then open http://localhost:5173. This mode (`.env.api`) turns the mock off. The login page shows **API connected** when it reaches `GET /api/health` (hover it for the address), or **API unreachable**.

The API allows the dev server's origin (`http://localhost:5173`) by default (`FRONTEND_ORIGIN`). A token lasts 60 minutes and lives in memory only, so a page reload asks you to sign in again.

## End-to-end tests
`e2e/` holds [Playwright](https://playwright.dev) tests that drive the production build in Chromium against the real API and database. They cover sign-up and sign-in, an owner's whole journey (project, members, tasks, status, edit, comments, dashboard, archive and restore), what a member and an outsider can and can't do, and the "changed by someone else" flow. [axe-core](https://github.com/dequelabs/axe-core) checks every screen and the main dialogs against WCAG A and AA rules, with real data on screen.

1. Once per machine: `npx playwright install chromium`.
2. Start the database and the API (see above) **with the rate limiter off**, because the tests sign up dozens of accounts in a minute from one address. In `task-manager-api`, PowerShell:
   ```
   $env:PORT=8081; $env:RATE_LIMIT_ENABLED='false'; ./mvnw spring-boot:run
   ```
3. Stop any dev server on port 5173, then `npm run e2e`. CI runs the same tests on every push and pull request (see Continuous integration). Playwright builds the app, serves it on 5173 (the origin the API allows) and runs the tests. The API address defaults to `http://localhost:8081`; set `E2E_API_URL` for another one.

Each test makes its own accounts and projects (unique `@example.com` emails), so the tests are independent and can run on a database that already has data, demo data included. They refuse any API that isn't on this machine. When a test fails, `npx playwright show-trace test-results/<test>/trace.zip` replays it step by step; `npm run e2e:ui` runs them in Playwright's window.

Every `.env*` file except `.env.example` and `.env.api` (one non-secret switch) is git-ignored, so never commit real values. `VITE_*` values are built into the public JavaScript bundle, so they must never be secrets. Production builds never include the mock, whatever the settings: CI checks every build with `npm run check:no-mock` ([scripts/check-no-mock.mjs](scripts/check-no-mock.mjs)), which fails if MSW's worker, the mock's token prefix or any seed account is in `dist/`.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 (the backend's CORS allows this origin) |
| `npm run dev:api` | Same, against the real backend instead of the mock |
| `npm run seed:demo` | Demo accounts and projects in a local backend, through its API |
| `npm run e2e` | End-to-end and axe-core tests against the real API (see above) |
| `npm run e2e:ui` | The same in Playwright's window, to watch or debug |
| `npm run check:no-mock` | Fails if mock API code is in `dist/` (run after `build`) |
| `npm run build` | Type-check and production build |
| `npm run lint` | oxlint |
| `npm test` | Run component tests once |
| `npm run test:watch` | Run tests in watch mode |

## Security notes
- The browser only talks to the Spring Boot API. Never put database credentials or Supabase keys here.
- The JWT lives in memory, so a page reload signs the user out (V1 requirement).
- Hidden buttons are only a convenience: every permission is enforced by the backend. Who may do what, on every endpoint and screen: [permissions table](https://github.com/MohamadAlhasan13/task-manager-api/blob/develop/docs/design/10-permissions.md) (in task-manager-api).

Latest full build and test run: [docs/test-results.md](docs/test-results.md). Accessibility notes, checks and open points: [docs/accessibility.md](docs/accessibility.md). Security notes, including what must be done before deployment: [docs/security.md](docs/security.md).

## Continuous integration
`.github/workflows/ci.yml` runs on every push and pull request to `develop` and `main`, with two jobs:
- **Lint, build and test:** `npm ci`, a production dependency audit, `npm run lint`, `npm run build` (type-check plus production build), the no-mock check and `npm test`, on Node 22.
- **End-to-end tests (real API):** starts a throwaway PostgreSQL, builds and starts [task-manager-api](https://github.com/MohamadAlhasan13/task-manager-api) (its `develop` for every pull request, including a release PR into main, since that ships with the API's own develop → main PR; the same branch name for a push), then runs `npm run e2e`, axe-core checks included. On failure it uploads the Playwright report, traces and the API log as the `e2e-report` artifact. It never touches Supabase and needs no secrets.

## Git workflow
- `main` holds released phases. Never push or merge into it directly; the team lead merges `develop` → `main` after approval. Merge the API's release PR before this one, so the push to `main` is tested against the API's `main` with the same changes.
- Branch protection (enabled 2026-12-09, team lead review): `main` and `develop` accept changes only through pull requests with green CI. `main` also needs one approving review. Force-pushes and branch deletion are blocked, and the rules apply to admins too.
- `develop` is the integration branch. Every feature or fix gets its own branch from `develop` (`feature/...`, `fix/...`, `test/...`, `ci/...`), and a PR back into `develop` after review and a green CI run.
