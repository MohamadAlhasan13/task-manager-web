# Accessibility notes (Phase 3)

Target: **WCAG 2.1 level AA** for every screen of the spec. This page lists what the app does, how
each point was checked, and what is still open. Date: 2026-12-10.

## How it was checked
| Check | How | Result |
|---|---|---|
| Colour contrast | `src/styles/tokens.test.ts` computes the WCAG contrast of every colour pair the app uses, straight from `tokens.css`. It runs in CI with the other tests | 15 text pairs ≥ 4.5:1, 5 border and focus pairs ≥ 3:1 (table below) |
| Page structure | A script opened every screen in headless Edge, on desktop (1280 px) and on a phone (390 px), and checked: every form control has a label, every button and link has a name, exactly one `h1`, no skipped heading levels, no duplicate ids, every `aria-describedby` / `aria-labelledby` points to an element that exists, one `main` landmark, `lang` set, no sideways scrolling | **20 of 20 screens: no issues** ([results](screenshots/audit.json)) |
| Keyboard and focus | Component tests with Testing Library and `user-event` (keyboard events, focus checks) | Part of the 206 passing tests (see below) |
| Rule engine (Phase 4) | [axe-core](https://github.com/dequelabs/axe-core) in the Playwright end-to-end tests (`e2e/accessibility.spec.ts`): the production build against the real API, with real data on screen. WCAG 2.0, 2.1 and 2.2 level A and AA rules on login and registration (empty and with errors), the projects list (also with archived projects), project page as list and board, members dialog, new project and new task dialogs with errors, dashboard, task page with a comment, edit task dialog, profile, an archived project and the not-found page | **No violations** on all 16 states (2026-12-13). A deliberately broken page (image without text, unnamed button, low contrast) fails as expected, so the check is live |
| Screen reader names | Tests find elements the way assistive technology does: `getByRole('button', { name })`, `getByLabelText`, `toHaveAccessibleDescription` | Every screen test uses these queries, so a missing label fails a test |

## Found and fixed
| Problem | Fix |
|---|---|
| Form control borders (`--color-border-strong` #9aa5b1) were **2.50:1** against white; WCAG 1.4.11 asks for 3:1 so people can see where a field is | Now #7b8794 (3.66:1 on white, 3.41:1 on the page background, 3.25:1 on muted surfaces). `tokens.test.ts` keeps it that way. Branch `fix/control-border-contrast` (PR #20) |
| The required-field `*` was part of the label text, so a screen reader read "Email star" | The star is added with CSS `::after`; the field is marked `required` instead (PR #13) |
| Dialogs put focus on the × button first | Focus goes to the first field (or to Cancel in confirmations) (PR #13) |
| The Menu button showed on desktop next to the full navigation | The rule hiding it is now more specific than the Button's own `display` (PR #16) |

## What the app does
**Structure**
- One `h1` per page, then `h2` sections in order. Landmarks: `header`, `nav` ("Main"), `main`.
- A "Skip to content" link is the first thing Tab reaches.
- Page language is set (`<html lang="en">`).

**Keyboard**
- Everything works with a keyboard. Native controls are used wherever possible: `button`, `a`, `select`, radio buttons for List / Board. There is no click-only `div`.
- The board has no drag and drop. Cards move with their status dropdown, which works the same with a keyboard, a screen reader or a phone.
- **Dialogs:**
  - Focus moves into the dialog, and Tab stays inside it.
  - Escape closes it, and focus returns to the button that opened it.
  - The page behind it doesn't scroll. Under 600 px the dialog becomes a bottom sheet.
- **Confirmations** (archive, remove member, delete task) start on **Cancel**, so pressing Enter by accident does nothing harmful.
- **Focus ring:** every control shows a 3 px ring (`--color-focus`, 4.82:1 or more against the background).

**Forms**
- Every field has a visible `label`. Hints and errors are linked with `aria-describedby`, and an invalid field has `aria-invalid`.
- On submit, focus moves to the first invalid field. Errors clear as the user types.
- The backend's field messages are rewritten in plain words ("must not be blank" becomes "This field is required").

**Feedback**
- **Loading:** spinners are `role="status"` with a text label.
- **Errors:** error banners are `role="alert"` and say what to do next (Try again, or Reload for "changed by someone else").
- **Toasts:** a polite live region ("Notifications") announces them. Error toasts stay until closed; the others close after 5 s.
- **Paging:** "Page 2 of 3" is announced when the page changes.

**Colour and text**
- Status, priority, role, "Archived" and "Overdue" are always written in words; colour is only a second hint.
- An overdue task has a red edge **and** an "Overdue" badge.
- All text meets AA contrast (table below).
- Layouts reflow from 1280 px down to 375 px without sideways scrolling: the task table becomes labelled cards, filters wrap, and the board stacks its columns.
- Long task titles and comments wrap instead of widening the page.
- Animations are turned off when the system asks for reduced motion (`prefers-reduced-motion`).

**Lists and tables**
- The task list is a real `table` with a caption and column headers. On phones it is shown as cards, but its table roles are set explicitly so screen readers still announce it as a table.
- The board columns and dashboard lists are labelled lists ("To do (15)", "Overdue").

## Contrast
Computed from `src/styles/tokens.css` by `src/styles/tokens.test.ts`.

| Pair | Used for | Ratio | Needed |
|---|---|---|---|
| `--color-text` on `--color-bg` / `--color-surface` | Body text | 13.75 / 14.76 | 4.5 |
| `--color-text-muted` on `--color-bg` / `--color-surface` / `--color-surface-muted` | Secondary text, table headers | 6.02 / 6.46 / 5.74 | 4.5 |
| `--color-primary` on `--color-surface` / `--color-bg` | Links, ghost buttons | 6.70 / 6.24 | 4.5 |
| `--color-on-primary` on `--color-primary` | Primary buttons, selected view | 6.70 | 4.5 |
| `--color-on-danger` on `--color-danger` | Danger buttons | 6.47 | 4.5 |
| `--color-danger` on `--color-surface` | Field errors | 6.47 | 4.5 |
| Badge text on badge background (neutral, info, success, warning, danger) | Status, priority, Overdue | 8.69, 8.49, 6.49, 6.37, 6.80 | 4.5 |
| `--color-border-strong` on `--color-surface` / `--color-bg` / `--color-surface-muted` | Form control and button borders | 3.66 / 3.41 / 3.25 | 3 (non-text) |
| `--color-focus` on `--color-surface` / `--color-bg` | Focus ring | 5.17 / 4.82 | 3 (non-text) |

## Tests that cover accessibility behaviour
- `components/ui/Dialog.test.tsx` (10): focus moves in, Tab and Shift+Tab stay inside, Escape closes, focus returns, scroll lock, Cancel first in confirmations.
- `components/ui/FormFields.test.tsx` (8): label, hint and error are linked; `aria-invalid`; required marker not in the accessible name.
- `components/AppLayout.test.tsx` (3): skip link, Menu button with `aria-expanded` on small screens.
- `components/toast/Toast.test.tsx` (4): toasts are announced in the live region; error toasts stay.
- `styles/tokens.test.ts` (21): colour contrast.
- **Screen tests:** every screen test (`pages/*.test.tsx`) finds controls by role and accessible name, and checks focus after validation errors and in dialogs.

## Not done yet (open points)
- **No real screen reader test.** Names, roles and live regions are checked by tests and by the audit script, but nobody has listened to the app with NVDA, JAWS or VoiceOver yet. Suggested for Phase 4, together with the end-to-end tests.
- **axe-core runs locally, not yet in CI.** Phase 4 step 4 adds the end-to-end tests, axe included, to CI.
- **No dark mode.** The app uses its light theme even when the system asks for dark. This isn't a WCAG requirement, and is noted as a possible later improvement.
- **Zoom checked through reflow:** the 390 px phone check stands in for 400 % zoom (WCAG 1.4.10 reflow); browser zoom itself wasn't tested by hand.
