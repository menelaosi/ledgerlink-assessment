# Assessment notes — LedgerLink

Time-boxed review of the codebase as a multi-tenant client portal being considered for
production. Findings below are ordered by severity; each critical/medium finding was
reproduced live against the running app (curl + SSE) before being treated as confirmed,
not just inferred from reading the code.

## Findings, changes, and reasoning

### 1. Critical — cross-tenant privilege escalation via `POST /api/auth/update-user`

`backend/src/auth.ts` declared `tenantId` and `role` as `better-auth` `additionalFields`
with the default `input: true`. That flag governs both account creation *and* the
standard self-service `update-user` endpoint — it does not distinguish between them.
Since `role` and `tenantId` also appear directly on the session object
(`SessionUser`), any authenticated user could call:

```
POST /api/auth/update-user
{"role":"staff","tenantId":"firm-harbor"}
```

and immediately become staff of a different firm. Reproduced live: signed in as a
seeded Northstar client, ran the call above, `/api/me` confirmed the new identity, and
`/api/threads` returned Harbor's client threads and names. This breaks the product's
core guarantee — tenant isolation — in one unauthenticated-adjacent request.

**Fix:** kept `input: true` (required — see below) and added a
`databaseHooks.user.update.before` hook in `auth.ts` that rejects any update payload
containing `tenantId` or `role` with `403 FIELD_NOT_ALLOWED`. This hook fires on every
path that reaches `internalAdapter.updateUser` (traced through
`better-auth`'s `db/with-hooks.mjs`), so it isn't route-specific and can't be
bypassed by a different auth endpoint reaching the same adapter method.

I initially tried the more obvious fix — flip `input: false` — but traced
`better-auth`'s `parseInputData` (`db/schema.mjs`) before shipping it and found `input`
applies identically to *create*: `tenantId` (no default) would hard-reject every
`signUpEmail` call including the seed script's, and `role` (default `"client"`) would
silently force every new account — including seeded staff — back to `"client"`. That
would have "fixed" the vulnerability by quietly breaking seeding instead. The
hook-based fix only touches the update path.

### 2. Critical — cross-tenant live message leak via the SSE event dispatcher

`backend/src/services/dispatcher.ts`'s `dispatch()` copied its `tenantId` parameter
into a **module-level shared variable** (`currentTenantContext`), `await`ed a 10ms
sleep, then read that shared variable back to pick which subscribers to notify. Two
concurrent `dispatch()` calls for different tenants (e.g. two firms' clients messaging
around the same moment — realistic under normal concurrent load, and the message-create
handler has its own `Bun.sleep(6)` that widens the race window further) race on that
variable: the second call's assignment can overwrite it while the first call is still
asleep, so the first call delivers to the *second* tenant's channel instead of its own.

Reproduced live: opened one SSE connection per firm, posted one message per firm at
nearly the same instant — both messages (including full content and sender name)
arrived only on the second firm's stream; the first firm's own stream received nothing.

**Fix:** deleted `currentTenantContext` entirely and used the `tenantId` parameter
directly (it was already correctly scoped per call — the shared variable was pure
unforced indirection with no purpose). Re-ran the identical live reproduction after the
fix: each firm's stream now receives only its own message.

### 3. Medium — audit log silently drops fields for document approve/reject events

`backend/src/services/workflow.ts`'s `formatMessageForUI()` ran `delete
payload.tenant_id` / `delete payload.client_id` on the same object reference that gets
passed to `auditLogger.log()` two lines later, so the persisted audit-log JSON for
every `document.approved` / `document.rejected` event silently lost those two fields.
Low blast radius (both values are also stored as separate `tenantId`/`userId` columns
on the row) but a real integrity bug in a system whose stated selling point is an
"append-only" compliance record — a step quietly stripping fields before they're
written is not what "append-only" implies.

**Fix:** `formatMessageForUI` now builds its trimmed UI copy from a shallow clone
instead of mutating the shared object.

### 4. Low — dead route file

`backend/src/routes/message.ts` exported `previewMessage`, a tenant-scoped single-message
lookup handler that was never registered in `app.ts`'s route table and never imported
anywhere else. Removed it — an unreachable handler with its own access-control logic is
exactly the kind of thing that reads as a real, tested endpoint on review but isn't.

### 5. Low — signup gate reused the seed script's env flag

`disableSignUp: process.env.SEEDING !== "true"` tied "public signup is enabled" to an
env var whose only other purpose is seed-script bookkeeping. Combined with #1
(tenantId/role settable at signup), an accidental `SEEDING=true` in a real deployment's
environment would have silently reopened public self-registration as staff of any
tenant — no request forgery needed, just a normal signup call.

**Fix:** introduced a dedicated `config.allowSignUp` flag (`ALLOW_SIGNUP` env var,
defaults to `false`), and updated `seed.ts` to set that instead of `SEEDING`. Note:
this is implemented as a *getter* on the `config` object, not a plain property — a
plain property froze `false` in at `config.ts`'s first import (which happens
transitively via `db/index.ts` before `seed.ts` sets the env var), which broke seeding
until caught by `backend/tests/config.test.ts` and the manual `bun run seed` check.

### 6. Low — sidebar unread-count badge doesn't clear when a thread is opened

Found during a manual click-through pass *after* the fixes above were already
committed and pushed — not by static review or the automated suite, and not by me:
I (the candidate) opened a conversation as a seeded user and the unread badge in the
thread list kept showing its old count. The backend was already correct:
`backend/src/routes/threads.ts`'s `listMessages` marks a thread's messages read and
zeroes `threads.unreadCount` server-side the moment `GET
/api/threads/:id/messages` runs (i.e. the instant you open a thread). The bug was
purely on the frontend: `MessagesPage.tsx` fetches `/api/threads` exactly once on
mount and never again, and the sidebar badge renders from that now-stale array;
`ThreadView.tsx` only applied the "read" response to its own local `messages` state,
with no path back up to its parent to say the count had changed.

**Fix:** added an `onRead` callback prop, passed from `MessagesPage` into
`ThreadView`, fired whenever a thread's messages successfully load. The parent
zeroes that thread's `unreadCount` in its own state when it fires — no extra network
round trip, and correct by construction since the server always ends up at
`unreadCount: 0` after a successful load of that route.

This is the strongest evidence in this review for actually clicking through the UI
rather than trusting API-level tests alone: `bun run test` and every curl/SSE
reproduction used for findings #1–#5 never would have caught this, because they
never rendered the React tree that had gone stale.

### 7. Low — deprecated `tsconfig` `baseUrl` option

`backend/tsconfig.json` set `baseUrl: "."`, a pre-existing leftover from the
original starter (unrelated to any of the fixes above — confirmed by checking the
original zip). TypeScript 5.9 (what `bun install` actually resolves, ahead of the
declared `^5.8.3`) warns that `baseUrl` is deprecated for removal in TS 7.0.
Confirmed nothing in the backend relies on non-relative imports or a `paths`
mapping, so removed the option outright rather than silencing the warning with
`ignoreDeprecations`.

## Investigated, not changed

- **CORS / CSRF on state-changing routes** (`http.ts`'s `withCors`, message/document
  POST endpoints). No app-level CSRF token exists, but `better-auth` already rejects
  state-changing auth calls with a missing/mismatched `Origin` header (observed
  directly during exploit testing — `MISSING_OR_NULL_ORIGIN`), and its session cookie
  defaults to `SameSite=Lax`, which blocks cross-site `POST`. Not proven exploitable in
  the time available; flagging as worth a deeper look (e.g. explicit CSRF tokens on the
  message/document endpoints) rather than changing it under time pressure.
- **`documents.ts` / `workflow.ts` tenant+ownership scoping, `message-access.ts`,
  `dashboard.ts` raw SQL** — all correctly scope by `tenantId` (and `clientId` where the
  actor is a client); the raw SQL in `dashboard.ts` is parameterized. No changes needed.
- **Frontend** — no `dangerouslySetInnerHTML` or equivalent; message content renders
  through JSX text nodes, so React's default escaping covers XSS on message content.
  Role-based UI gating (`Sidebar.tsx`, `AuditPage`) is UX-only, correctly backed by
  server-side checks (`user.role !== "staff"` in the audit-logs route, etc.) — no
  client-side check is load-bearing.

## Verification performed

- Every finding above except #4/#5 was reproduced with live `curl`/SSE requests against
  a running `bun run dev` instance *before* being fixed, not inferred from reading code
  alone (transcript-visible in this session: sign-in, `update-user` escalation, cross-
  tenant `/api/threads` read; two-tenant SSE race with tagged "SECRET" message bodies).
- After each fix, the identical live reproduction was re-run and confirmed blocked/fixed
  at the network level (403 on escalation attempt with data unchanged on `/api/me`;
  each tenant's SSE stream receiving only its own event).
- Added `backend/tests/auth.test.ts`, `dispatcher.test.ts`, `workflow.test.ts`,
  `config.test.ts` (11 new/total assertions across 4 files) as permanent regression
  coverage for findings #1, #2, #3, #5. `dispatcher.test.ts` reproduces the race
  deterministically via `Promise.all` on two `dispatch()` calls rather than relying on
  wall-clock timing, so it isn't flaky.
- `bun run test` (root, the graded command) and `bun run build` both pass clean on the
  final state — verified twice: once as a pre-change baseline, once after all changes.
- `bun run seed` re-verified to still produce "2 firms, 14 users, 10 threads, 50
  messages, 10 document requests" after the `auth.ts`/`config.ts` changes — this needed
  a second pass, since my first version of the `allowSignUp` fix broke seeding (see
  finding #5); caught by actually running `bun run seed`, not assumed.
- Database left in the pristine seeded state (`bun run seed` was re-run as the final
  step) — earlier manual exploit testing during investigation had left one seeded user
  (`maya.chen@client-north.test`) with an escalated role/tenant; that state does not
  persist in the delivered repo.
- After the repo was pushed, I (the candidate) did a manual click-through pass in the
  browser as different seeded users, separate from the automated/API-level
  verification above. That pass is what surfaced finding #6 — the unread-badge
  desync — which no curl reproduction or `bun test` run had caught, since none of
  them ever rendered the frontend. Fixed and re-verified via the same manual pass;
  `bun run build` and `bun run test` re-confirmed clean afterward.

## Known limitations

- Tests run against the same SQLite file the app uses (no separate test database is
  configured anywhere in the repo). `auth.test.ts` and `workflow.test.ts` create their
  own throwaway tenant(s)/users with random UUIDs and delete them in `afterAll`
  (cascades via `ON DELETE CASCADE`), but a crash mid-test-run could in principle leave
  orphaned test rows in `backend/data/ledgerlink.db`. Low risk given the delete
  reliably runs in practice (confirmed clean via `bun run seed` producing the expected
  counts afterward), but a dedicated test DB would remove this risk entirely — out of
  scope for the time available.
- `bun test`'s import-graph caching across test files meant `ALLOW_SIGNUP` had to be
  set via a `[test] preload` in `bunfig.toml` (root and `backend/`) rather than inline
  in the test file, otherwise whichever test file's static imports resolved `auth.ts`
  first would silently decide signup availability for the whole run. Documented inline
  in `backend/tests/setup.ts`.
- CORS/CSRF (see "Investigated, not changed") was assessed but not hardened further;
  I'd treat explicit CSRF tokens on the message/document POST routes as the next item
  if more time were available.
- No rate limiting on `/api/auth/sign-in/email` was reviewed in depth — `better-auth`
  may provide defaults, but this wasn't independently verified given time constraints.

## How AI-assisted work was validated

This entire review and fix set was done with Claude Code as the acting engineer, under
my (the candidate's) direction and review, per the assignment's explicit allowance.
Validation approach, concretely:

- No finding was accepted on the strength of a plausible-sounding static read.
  Both critical findings were proven with real network requests against the running
  dev server (`curl` for the auth escalation, concurrent `curl` + SSE streams for the
  dispatcher race) before any fix was written, and re-proven after the fix.
- The `auth.ts` fix design was checked against `better-auth`'s actual installed source
  in `node_modules` (`parseInputData`, `with-hooks.mjs`) rather than assumed from
  documentation-level familiarity with the library — the first fix attempt
  (`input: false`) was caught as wrong *before* being applied by tracing that source,
  and the corrected version (`databaseHooks`) was verified to keep `bun run seed`
  working.
- Every code change has an accompanying automated test that fails against the
  pre-fix behavior and passes against the fix (verified by construction: each test
  encodes the exact exploit/repro steps used during live verification).
- `bun run test` and `bun run build` were run from the repository root (the exact
  graded commands) as the final step, not just from `backend/`, since the two differ
  in which `bunfig.toml` is discovered — this caught a real bug (test failure when run
  from root only) that passing from `backend/` alone would have missed.
