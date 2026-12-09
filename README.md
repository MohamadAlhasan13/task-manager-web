# Task Manager Web

[![CI](https://github.com/MohamadAlhasan13/task-manager-web/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/MohamadAlhasan13/task-manager-web/actions/workflows/ci.yml)

React frontend for the Task Management System training project.

**Status:** Phase 1 starter. It has routing for the six screens, protected pages, a typed API client, in-memory authentication state and component tests. The screens are placeholders.

| Phase | Status |
|---|---|
| 1. Planning (design documents, starter projects) | ✅ Approved |
| 2. Backend ([task-manager-api](https://github.com/MohamadAlhasan13/task-manager-api)) | ✅ Approved |
| 3. Frontend: the screens, built against the backend API contract | Next |
| 4. Integration: connect the screens to the API, end-to-end tests | Planned |

## Stack
React 19, TypeScript 5.9 (strict), Vite 8, React Router, Vitest, Testing Library, oxlint.

## Structure (`src/`)
| Folder | Purpose |
|---|---|
| `api/` | `client.ts`: typed `fetch` wrapper that adds the JWT and turns errors into `ApiError`. `types.ts`: response types |
| `auth/` | `AuthProvider` keeps the token **in memory only** (spec section 11); `useAuth` hook. `signIn`/`signOut` update `api/tokenStore` synchronously, so the very next request already has (or no longer has) the token |
| `components/` | Reusable pieces: `ProtectedRoute`, `AppLayout`, `ApiStatus`, `PagePlaceholder` |
| `pages/` | Screens: Login, Register, Projects, Project detail, Task detail, Dashboard, Profile |
| `test/` | Test setup and `renderWithProviders` helper |

## Routes
| Path | Screen | Access |
|---|---|---|
| `/login`, `/register` | Login / Registration | Public |
| `/projects` | Projects list | Signed in |
| `/projects/:projectId` | Project detail (tasks) | Signed in |
| `/projects/:projectId/dashboard` | Dashboard | Signed in |
| `/tasks/:taskId` | Task detail | Signed in |
| `/profile` | Profile + logout | Signed in |

## Running locally
1. Start the backend (see `task-manager-api`).
2. Install dependencies: `npm install`
3. Optional: copy `.env.example` to `.env.local` and set `VITE_API_URL` if the API isn't on `http://localhost:8080`. Every `.env*` file except `.env.example` is git-ignored, so never commit real values. Note that `VITE_*` values are built into the public JavaScript bundle, so they must never be secrets.
4. Start the dev server: `npm run dev`, then open http://localhost:5173

The login page shows **API connected** when the frontend can reach `GET /api/health`.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 (the backend's CORS allows this origin) |
| `npm run build` | Type-check and production build |
| `npm run lint` | oxlint |
| `npm test` | Run component tests once |
| `npm run test:watch` | Run tests in watch mode |

## Security notes
- The browser only talks to the Spring Boot API. Never put database credentials or Supabase keys here.
- The JWT lives in memory, so a page reload signs the user out (V1 requirement).
- Hidden buttons are only a convenience: every permission is enforced by the backend.

Latest full build and test run: [docs/test-results.md](docs/test-results.md).

## Continuous integration
`.github/workflows/ci.yml` runs on every push and pull request to `develop` and `main`. It runs `npm ci`, `npm run lint`, `npm run build` (type-check plus production build) and `npm test` on Node 22.

## Git workflow
- `main` holds released phases. Never push or merge into it directly; the team lead merges `develop` → `main` after approval.
- Branch protection (enabled 2026-12-09, team lead review): `main` and `develop` accept changes only through pull requests with green CI. `main` also needs one approving review. Force-pushes and branch deletion are blocked, and the rules apply to admins too.
- `develop` is the integration branch. Every feature or fix gets its own branch from `develop` (`feature/...`, `fix/...`, `test/...`, `ci/...`), and a PR back into `develop` after review and a green CI run.
