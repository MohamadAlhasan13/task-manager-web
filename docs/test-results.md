# Build and test results

Newest first. Each phase adds its results here.

# Phase 4 summary (integration)

Date: 2026-12-13. Goal from the spec: connect the screens to the real API, check permissions, the dashboard and the end-to-end flows. Each step was a branch from `develop`, merged through a pull request with green CI, after the user's approval.

| Step | Branch / PR | What it did | Result |
|---|---|---|---|
| 1. Run the real stack locally | `feature/real-api-setup` (#29), API `docs/run-with-frontend` (API #31) | `npm run dev:api` (screens against the real API), `npm run seed:demo` (the mock's accounts and data, created through the API; refuses any non-local address), README for both repos | Checked by hand: seeding twice changes nothing; a remote address is refused; sign-in and project screens load from the API with no CORS or console errors |
| 2. Every screen against the real API | `fix/member-since-local-date` (#30) | Walked every screen as owner, member and outsider against the real API; compared all 25 mock error messages with the backend | **One mismatch, fixed:** "Member since" showed the UTC day instead of the user's day around midnight. Everything else matched (table below) |
| 3. End-to-end and accessibility tests | `test/e2e-playwright` (#31) | 11 Playwright tests on the production build against the real API; axe-core on 16 screen and dialog states | All pass; **axe-core: no violations** |
| 4. End-to-end tests in CI | `ci/e2e-real-stack` (#32), `ci/e2e-api-branch` (#34) | CI job: throwaway PostgreSQL, builds and starts the API, runs the e2e tests; report, traces and API log uploaded on failure | Green; 11 tests in about 25 s on GitHub's runner. #34 fixed which API branch a release PR uses, and a timing flaw in the comment tests (see "Problems found") |
| 5. Permissions table | API `docs/permissions-table` (API #32), `docs/link-permissions` (#33) | [Permissions table](https://github.com/MohamadAlhasan13/task-manager-api/blob/develop/docs/design/10-permissions.md): roles, the order of the checks, all 23 endpoints with messages and special cases, what each screen shows each role, which tests cover each rule | Built from the code on `develop`, linked from both READMEs |
| 6. This report | `docs/phase4-report` | Results, README status | docs only |

## Results on `develop`
| Check | Result |
|---|---|
| Frontend unit and screen tests (`npm test`, mock API) | **226 passed**, 24 files |
| Frontend end-to-end (`npm run e2e`, real API and PostgreSQL) | **11 passed**: auth, owner journey, permissions (member, outsider), edit conflicts, accessibility |
| axe-core (WCAG 2.0/2.1/2.2 A and AA) | **0 violations** on 16 states; a deliberately broken page fails, so the check is live |
| Lint, type-check, production build, no-mock check, production dependency audit | Clean |
| Backend (`./mvnw clean verify`, see the API's test results) | **239 passed** |
| Postman collection (Newman in the API's CI) | **90 requests, 175 assertions, 0 failures** |
| CI | Frontend: lint/build/test and end-to-end jobs. API: build/test and Newman jobs. All green on `develop` |

## Step 2: screens checked against the real API
| Area | Checked |
|---|---|
| Sign-in and registration | Wrong password; empty fields; an email that's taken (other letter case) shown on the Email field; new account signed in to the empty state |
| Projects | Create; archive with confirmation; "Show archived"; archived project and its tasks read-only; restore |
| Members | Add by email; unknown email (404); already a member (409) |
| Tasks | Create with assignee, priority and past due date (Overdue); defaults; status in list, board and task page; filters, due-date sort and paging (25 tasks, 3 pages) sent to the API as query parameters |
| Edit conflicts | A change saved through the API while the edit form was open: "Changed by someone else", Reload brings it in, Save works |
| Comments | Add; edit ("edited" label); Edit and Delete only on your own |
| Dashboard | Counts, overdue list and "Assigned to me" equal the API's response |
| Permissions | Member: no Edit or New task, status only on own tasks, can comment. Outsider: "Task not found", nothing leaked |

## Problems found, and fixed
| Problem | Found by | Fix |
|---|---|---|
| "Member since" showed the previous day for an account created after midnight local time (read in UTC, which is right only for due dates) | Step 2 walk against the real API | #30: due dates stay in UTC; timestamps use the user's time zone; tests with fixed zones |
| E2E tests timed out at random with 3 or more parallel browsers on a laptop (one create-task request waited 10 s) | Step 3 repeated runs | The database had no slow queries and the API served 200 parallel requests in under 0.5 s, so the laptop was overloaded. 2 workers: every run passed, no slower. E2E run on the production build instead of the dev server, which compiled on first load |
| The release PR (#26, develop → main) failed its new e2e check: it built the API's `main`, which doesn't have comment editing until the API's release PR is merged | CI on #26 after step 4 | #34: every pull request uses the API's `develop`; pushes use the same branch. Merge the API's release PR first |
| A comment unit test from #28 failed once on CI: it looked for "Edit your comment" before the signed-in user had loaded | CI on #34 | #34: the five comment tests wait for the user's own Edit button first; the file passed 5 runs in a row |

## Review notes and team lead answers (after Phase 3, before Phase 4)
Recorded here because they were done between the phases, 2026-12-12, each on its own branch with green CI.

| Item | Frontend PR | API PR |
|---|---|---|
| `version` required on every optimistic-locking change (D-44) | #23 | API #25 |
| Mock API must never reach production: CI checks every build | #24 | |
| Security notes, dependency audit in CI, Dependabot | #25 | API #27 (also client IP spoofing fixed, D-46) |
| CORS for rate limit headers and 429 (D-45); CI survives a failed Maven download | | API #26, API #24 |
| Team lead answer: restore archived projects (D-47) | #27 | API #29 |
| Team lead answer: authors edit and delete their own comments (D-48) | #28 | API #30 |
| Team lead answers: no ownership transfer; JWT 60 minutes (D-47) | no change needed | recorded in API #29 |

## Known limits
- **No real screen reader session yet** (NVDA, JAWS or VoiceOver). Names, roles and live regions are checked by tests, axe-core and the Phase 3 audit script.
- **E2E tests use one browser** (Chromium). Firefox and WebKit can be added to `playwright.config.ts` if wanted.
- **Not tested against Supabase in CI:** the e2e and Newman jobs use a throwaway PostgreSQL 17, by design (no production credentials in CI). The API was run against Supabase in Phase 2.
- **New CI check not required yet:** branch protection doesn't list "End-to-end tests (real API)" as required. The team lead can add it in the repository settings.

# Phase 3 summary (frontend screens)

Date: 2026-12-10. All Phase 3 work was built from `develop` on its own branch and merged through a pull request with a green CI run. The screens run against an in-browser mock of the backend API (MSW), which follows the backend's contract and rules. Connecting the real API is Phase 4.

| Branch / PR | What it added | Tests after the branch | CI |
|---|---|---|---|
| `feature/ui-foundation` (#13) | Design tokens, reusable UI components (buttons, fields, dialogs, cards, badges, paging...), toasts, responsive layout with skip link and Menu button | 64 | ✅ 20 s |
| `feature/api-contract-mock` (#14) | Typed API contract for every endpoint, MSW mock API with the backend's rule order, shared error handling | 109 | ✅ 37 s |
| `feature/auth-screens` (#15) | Login, Register, Profile; form validation; safe return to the page asked for | 138 | ✅ 27 s |
| `feature/projects-screens` (#16) | Projects list, new/edit project (sends `version`), archive, project header, members panel | 153 | ✅ 24 s |
| `feature/project-tasks` (#17) | Task filters, sort and paging in the URL; list and board views; status control; new task | 170 | ✅ 38 s |
| `feature/task-detail` (#18) | Task page, edit with `version` and Reload on 409, delete, comments | 179 | ✅ 31 s |
| `feature/dashboard` (#19) | Dashboard: counts by status, overdue, assigned to me | 185 | ✅ 34 s |
| `fix/control-border-contrast` (#20) | Form control borders to 3:1 contrast; contrast test for every colour pair | 206 | ✅ 27 s |
| `docs/phase3-results` | This report, accessibility notes, screenshots, README | docs only | |

## Environment
| | Local | CI (GitHub Actions) |
|---|---|---|
| OS | Windows 11 | ubuntu-latest |
| Node / npm | 24.11.1 / 11.6.2 | 22 LTS |
| Browser for screenshots and the audit | Microsoft Edge 158 (headless) | – |

## `npm ci && npm run lint && npm run build && npm test`
Run on `develop` @ `212e5a5` plus the contrast fix (`1b24b8c`, PR #20).

| Step | Result |
|---|---|
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm run lint` (oxlint) | 0 warnings, 0 errors |
| `npm run build` (`tsc -b` strict + Vite) | OK. JS 351 kB (109 kB gzip), CSS 24 kB (4.9 kB gzip) |
| Mock code in the production build | None: no `mockServiceWorker.js`, seed data or mock tokens in `dist/` |
| `npm test` (Vitest) | **206 passed, 0 failed, 0 skipped**, in 22 files |

| Test file | Tests | What it covers |
|---|---|---|
| `mocks/mockApi.test.ts` | 26 | The mock follows the backend contract: rule order (401 → 404 → 409 archived → 403 → 409 stale version), field errors, paging, sorting, rate limit |
| `styles/tokens.test.ts` | 21 | WCAG contrast of every colour pair in use |
| `pages/ProjectTasks.test.tsx` | 17 | Filters in the URL, paging, search, list and board, status control rules and stale version, new task |
| `pages/AuthScreens.test.tsx` | 14 | Login, register, profile, expired session, logout |
| `pages/ProjectsScreens.test.tsx` | 14 | Projects list, owner vs member, create, edit with stale version, archive, members panel |
| `components/ui/Display.test.tsx` | 12 | Badge, Card, EmptyState, ErrorBanner, Pagination, PageHeader, Spinner |
| `api/client.test.ts` | 11 | Token header, error bodies, network errors, `Retry-After` |
| `auth/AuthProvider.test.tsx` | 11 | In-memory token, protected routes, 401 signs out |
| `components/ui/Dialog.test.tsx` | 10 | Focus trap, Escape, focus return, scroll lock, confirmations |
| `pages/TaskDetail.test.tsx` | 9 | Task page, comments, edit with stale version and Reload, delete |
| `forms/validation.test.ts` | 9 | Rules, plain-word server messages, focus on the first error |
| `components/ui/FormFields.test.tsx` | 8 | Labels, hints, errors and `aria-*` links |
| `api/errors.test.ts`, `auth/redirect.test.ts` | 7 + 7 | What each error means to the user; only same-app return paths |
| `pages/Dashboard.test.tsx` | 6 | Counts, lists, empty states, capped lists, refresh after a task change |
| `App.test.tsx` | 5 | Signed-out redirect, API status line, login → register link, 404 page, dev-only component catalogue |
| `api/QueryProvider.test.tsx`, `components/ui/Button.test.tsx`, `components/toast/Toast.test.tsx` | 4 + 4 + 4 | Data cache rules, buttons, toasts |
| `components/ApiErrorBanner.test.tsx`, `components/AppLayout.test.tsx` | 3 + 3 | Error banner per error kind; skip link and Menu |
| `utils/format.test.ts` | 1 | Due dates read in UTC |

**Stability:** from #16 on, the full suite was run 2 to 5 times in a row on each branch, all green, and CI was green on every PR. One flaky test was investigated with a timing trace instead of being retried away: under a full parallel run on this machine, each step of the search test took about a second. Waits for async results are now 5 s; passing tests don't wait longer. Details in PR #17.

## Mutation checks
To prove the tests guard the important rules, each rule was broken on purpose and the tests were run. In every case the matching test failed. The code was then restored.

| Rule broken on purpose | Test that failed |
|---|---|
| Dialog: no focus return, no Tab trap | `Dialog.test.tsx` |
| Mock API: no `version` check, archived/owner checks swapped | `mockApi.test.ts` |
| A 401 doesn't sign the user out | `AuthProvider.test.tsx` |
| Edit and Archive shown on projects I don't own | `ProjectsScreens.test.tsx` |
| Status control shown to everyone | `ProjectTasks.test.tsx` |
| Status change sent without `version` | `ProjectTasks.test.tsx` |
| Page number kept when a filter changes | `ProjectTasks.test.tsx` |
| Task edit sent without `version` | `TaskDetail.test.tsx` |
| Edit and Delete shown to members | `TaskDetail.test.tsx` |
| Edit form not restarted after Reload | `TaskDetail.test.tsx` |
| An emptied assignee not sent as `null` | `TaskDetail.test.tsx` |
| Task changes don't refresh the dashboard | `Dashboard.test.tsx` |
| Old border colour (#9aa5b1) | `tokens.test.ts` (3 tests) |

## Browser checks
Every branch was checked in the browser with the mock API, at 1024 px and on a 375 px phone. For this report, a script opened all ten screens in headless Edge at 1280 px and 390 px, saved the [screenshots](screenshots/) and ran an accessibility audit on each. All 20 screens had no issues ([audit.json](screenshots/audit.json)); see [accessibility.md](accessibility.md).

| Screen (spec section 10) | Desktop | Phone |
|---|---|---|
| 1. Login / Register | [login](screenshots/desktop-01-login.png), [register](screenshots/desktop-02-register.png) | [login](screenshots/mobile-01-login.png), [register](screenshots/mobile-02-register.png) |
| 2. Projects list | [projects](screenshots/desktop-03-projects.png) | [projects](screenshots/mobile-03-projects.png) |
| 3. Project detail (tasks) | [list](screenshots/desktop-04-project-tasks-list.png), [board](screenshots/desktop-05-project-tasks-board.png), [members](screenshots/desktop-06-members-panel.png) | [list](screenshots/mobile-04-project-tasks-list.png), [board](screenshots/mobile-05-project-tasks-board.png), [members](screenshots/mobile-06-members-panel.png) |
| 4. Task detail | [task](screenshots/desktop-07-task-detail.png), [edit](screenshots/desktop-08-edit-task.png) | [task](screenshots/mobile-07-task-detail.png), [edit](screenshots/mobile-08-edit-task.png) |
| 5. Dashboard | [dashboard](screenshots/desktop-09-dashboard.png) | [dashboard](screenshots/mobile-09-dashboard.png) |
| 6. Profile | [profile](screenshots/desktop-10-profile.png) | [profile](screenshots/mobile-10-profile.png) |

## Problems found while checking, and fixed
| Problem | Found by | Fixed in |
|---|---|---|
| Mock code and `mockServiceWorker.js` shipped in the production build | Inspecting `dist/` | #14 |
| A revoked session went unnoticed on Profile (cache seeded at login) | Test | #15 |
| Menu button visible on desktop (CSS load order) | Browser check | #16 |
| Signing in after logout returned to the old page | Browser check | #16 |
| Search box could undo typing when the URL caught up with an earlier keystroke | Flaky-test investigation | #17 |
| Status toasts lost when a board card moved to another column | Code review while building | #17 |
| Comment box cleared only after the list reloaded | Test | #18 |
| Form control borders below 3:1 contrast | Contrast check for this report | #20 |

## Known limits (for Phase 4)
- The screens are tested against the mock API, not the real backend. Phase 4 connects them and adds end-to-end tests.
- No real screen reader session and no axe-core run yet (see [accessibility.md](accessibility.md)).

# Phase 1 review fixes

Date: 2026-12-05 · `task-manager-web` `develop` @ `42eeabf` · Backend `task-manager-api` `develop` @ `c09d76a`. The same report is kept in both repositories.

## Environment
| | Local | CI (GitHub Actions) |
|---|---|---|
| OS | Windows 11 | ubuntu-latest |
| Java | JDK 25.0.5 (compiles for release 21) | Temurin 21 |
| Maven | 3.10.2 via `mvnw` | 3.10.2 via `mvnw` |
| Docker | 29.8.2 (Testcontainers `postgres:17-alpine`) | runner Docker |
| Node / npm | 24.11.1 / 11.6.2 | 22 LTS |

## Backend: `./mvnw -B -ntp clean verify`
**BUILD SUCCESS** in 1 min 12 s. Jar: `target/task-manager-api-0.0.1-SNAPSHOT.jar`

| Test class | Kind | Tests | Result |
|---|---|---|---|
| `ConfigurationProfilesTest` | Config (YAML) | 3 | ✅ |
| `HealthControllerTest` | Web slice (security, CORS) | 9 | ✅ |
| `GlobalExceptionHandlerTest` | Web slice (error statuses) | 14 | ✅ |
| `JsonSecurityErrorHandlerTest` | Unit | 2 | ✅ |
| `TaskManagerApiApplicationTests` | Integration, real HTTP + PostgreSQL container | 4 | ✅ |
| `UtcTimeZoneTest` | Unit | 1 | ✅ |
| **Total** | | **33** | **0 failures, 0 errors, 0 skipped** |

## Frontend: `npm ci && npm run lint && npm run build && npm test`
| Step | Result |
|---|---|
| `npm ci` | OK, `npm audit --omit=dev`: 0 vulnerabilities |
| `npm run lint` (oxlint) | 0 warnings, 0 errors |
| `npm run build` (`tsc -b` strict + Vite) | OK, JS 263 kB (83.5 kB gzip) |
| `npm test` (Vitest) | **22 passed** in 3 files: `App.test.tsx` 5, `api/client.test.ts` 7, `auth/AuthProvider.test.tsx` 10 |

## CI
Both repositories run `.github/workflows/ci.yml` on every push and PR to `develop` and `main`. All runs for the review-fix PRs were green. On the Linux runner the Testcontainers test also runs, with 0 skipped.

## Manual checks
| Check | Result |
|---|---|
| `spring-boot:run` with no DB variables (machine-wide `DB_PASSWORD` still set) | Profile `local`, connects to `localhost:5433`, no generated-password log |
| `SPRING_PROFILES_ACTIVE=prod` with no `DB_URL` (`java -jar`) | Startup fails at once (`'url' must start with "jdbc"`) and never falls back to localhost |
| `GET /api/health` | 200 `{"status":"UP"}` |
| `GET /api/projects` (no token) | 401 `ApiError` JSON |
| `POST /api/auth/login` (public, not implemented yet) | 404 `ApiError` JSON, not 401 or 500 |
| Browser: open `/projects` while signed out | Redirects to `/login`, which shows "API connected" (frontend → API on 8081) |
| Token timing regression tests with the old `useEffect` code restored | 2 of 3 fail (bug reproduced). With the fix: all pass |

## Review items → PRs
| Review item | Backend PR | Frontend PR |
|---|---|---|
| Git workflow (`develop`, PRs for existing branches) | #1 | #1 |
| DB config / env inconsistencies, local vs prod | #2 | — |
| Exception handling keeps status codes | #3 | — |
| Review and improve existing tests | #4 | — |
| `.env` rules in `.gitignore` | — | #2 |
| Auth token timing | — | #3 |
| Auth test coverage | — | #4 |
| GitHub Actions CI | #5 | #5 |
| Minor code quality and docs match the code | #6 | #6 |
| Build/test results documented | docs/test-results.md | this document |
