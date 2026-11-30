# Job Hunt Tracker

A personal project: a single-page app to track job applications on a board, in a filterable list and in
stats. Live demo: https://condao13.github.io/job-hunt-tracker/

Built with **React 19**, **TypeScript**, **TanStack Query**, **React Router** and tested with
**Vitest** and **Testing Library**.

![Board](docs/board.png)

## Features

- Board with one column per status (Wishlist, Applied, Interview, Offer, Rejected); move a card to its next
  status in one click. Cards waiting a week for an answer are tagged "Follow up".
- List of applications with a status filter kept in the URL (`?status=Applied`), so it survives a reload.
- Add and edit applications in a validated, accessible form; delete from the detail page.
- Stats: interview rate, average salary and a bar chart drawn in plain SVG.
- Runs against the real backend, [job-hunt-api](https://github.com/condao13/job-hunt-api) (NestJS + PostgreSQL), with login,
  server-side validation shown next to each field, conflict detection when the same application was
  changed elsewhere, and "paste a job post, fill the form with AI".
- Or without a server (demo mode, used on GitHub Pages and in most tests): a small fake REST API runs
  in the browser, keeps data in `localStorage` and behaves like a network (async, latency, copies,
  simulated failures).

## Technical decisions

- **Server state vs UI state.** Everything that comes from the API lives in TanStack Query (cached by key,
  invalidated after writes); only screen state lives in `useState`.
- **Business rules as pure functions** (`src/domain/applications.ts`): validation, counts, interview rate,
  follow-ups and the pipeline order, all unit-tested.
- **Derived data is computed during render**, not copied into state. The edit form is reset with a `key`
  instead of an effect that syncs props into state.
- **Routing**: hash router for GitHub Pages; the Stats page is code-split with `React.lazy` and `Suspense`.
- **Tests** use the user's view (roles, labels, text): unit tests for the rules and the API, component tests
  for the form and integration tests that mount the real routes with a memory router.

## Connected to the API

`VITE_API_URL` decides the backend at build time. Set → the app talks to job-hunt-api; unset → demo
mode with the fake API. Pages and hooks only know the `ApiClient` interface (`src/api/api-client.ts`);
`src/api/http.ts` and `src/api/fake.ts` implement it.

- **Errors become types** (`src/api/errors.ts`): 400 → `ValidationError` (the API's messages start with
  the field name, so each goes under its input), 401 → `UnauthorizedError` (session cleared, back to
  login with "your session expired"), 404 → `NotFoundError`, 409 → `ConflictError`, no answer at
  all → `NetworkError` (API down, wrong URL, or CORS). Other errors keep the API's message and the
  `X-Request-Id`, which finds the request in the server logs.
- **Optimistic concurrency:** every application has a `version`. Saving sends the version on screen.
  If someone saved first, the API answers 409: the board refreshes itself, and the detail page,
  which may hold unsaved edits, asks before loading the newer version.
- **Lists:** the API pages results (max 100). The client keeps reading pages until it has
  `X-Total-Count` items, because the board needs all of them.
- **Login:** `POST /auth/login` returns a JWT, sent as `Authorization: Bearer ...`. The session is
  kept in `localStorage` so a reload doesn't log out, and read through `useSyncExternalStore`.
  Trade-off: any script on the page can read `localStorage`, so an XSS bug would leak the token. The
  safer design is an httpOnly cookie set by the API. Logging out also drops the query cache, so the
  next user never sees the previous one's data.
- **Tests:** `src/api/http.spec.ts` checks every status code with a fake `fetch`.
  `src/pages/server-mode.spec.tsx` runs the real pages and the real HTTP client against a fake server
  (`src/test/fakeServer.ts`): login, wrong password, validation errors, a conflict, an expired
  session, the API being down, and the job post import.

## Getting started

```bash
npm install
npm run dev        # demo mode: http://localhost:5173
npm test
npm run build      # type-check with tsc and build to dist/
```

With the API: start job-hunt-api (see its README; `npm run db:seed` creates `demo@example.com` /
`demo-password`), then:

```bash
cp .env.example .env.local   # VITE_API_URL=http://localhost:3000
npm run dev                  # log in with the demo account
```

The API only accepts requests from the origins in its `CORS_ORIGIN` (default
`http://localhost:5173`).

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`: it installs dependencies, runs the tests, builds the
app and publishes `dist/` to GitHub Pages. Without configuration it builds the demo. Once the API is
online, add a repository variable `VITE_API_URL` (Settings → Secrets and variables → Actions →
Variables) with its URL, and add the Pages address (`https://<user>.github.io`) to the API's
`CORS_ORIGIN`.
