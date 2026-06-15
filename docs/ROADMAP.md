# ROADMAP.md — Contractly MVP-1

This roadmap breaks MVP-1 into small, independently verifiable milestones.
Work through them in order. Each milestone should be planned (Plan Mode),
built, and **manually run and verified by you** before starting the next one.
Commit to git after each verified milestone.

This roadmap covers MVP-1 only (the validation slice). For how MVP-1 relates
to the full product roadmap, see PRD Section 10.3 — MVP-1 corresponds to a
narrowed version of "Phase 1," focused on the lifecycle engine wedge before
AI drafting, e-signature, or Connect.

---

## Milestone 0 — Project scaffold

- Initialize Next.js (App Router, TypeScript, Tailwind) project
- Set up Supabase project (Postgres + Auth + Storage)
- Connect Prisma to Supabase Postgres
- Confirm `npm run dev` runs and shows a default page
- Commit: "Initial scaffold"

**Verify:** App runs locally, connects to Supabase (e.g. a test query
succeeds).

---

## Milestone 1 — Auth and workspaces

- Implement signup/login via Supabase Auth (email/password)
- On signup, create a `Workspace` and a `WorkspaceMember` linking the user
  to it (single-workspace-per-user is fine for MVP-1; multi-workspace
  membership can come later)
- Basic dashboard shell (`(dashboard)/layout.tsx`) with nav, protected by
  auth
- Enable RLS on `Workspace` and `WorkspaceMember` tables

**Verify:** Can sign up, log in, log out. Logged-out users can't access
`/dashboard`. A new user gets their own workspace.

---

## Milestone 2 — Contract data model and repository CRUD

- Write `prisma/schema.prisma` for `Contract`, `Counterparty`, `StatusEvent`
  (per `docs/ARCHITECTURE.md` Section 3)
- Run migrations
- Enable RLS on all workspace-scoped tables
- Build `/contracts` page: list view (empty state initially)
- Build `/contracts/new`: manual contract creation form (title, category,
  counterparty, effective date, end date or term length, renewal type,
  notice period, value)
- Build `/contracts/[id]`: detail view showing all fields

**Verify:** Can create a contract via the form, see it in the list, open its
detail page. Data is scoped to the logged-in user's workspace (test with two
separate accounts — they shouldn't see each other's contracts).

---

## Milestone 3 — Lifecycle state machine

- Implement `lib/lifecycle/state-machine.ts`: defines valid statuses and
  valid transitions per PRD Section 5.2
- Every transition writes a `StatusEvent` row (timestamp, from/to status,
  triggered_by)
- Add status-change UI on the contract detail page (e.g. "Mark as Active",
  "Mark as Terminated" with reason field, "Archive")
- Write tests in `lib/lifecycle/__tests__/state-machine.test.ts` covering
  valid and invalid transitions

**Verify:** Can move a contract through Draft → Active → Terminated (with
reason) and see the StatusEvent history on the contract detail page. Invalid
transitions (e.g. Archived → Active) are rejected.

---

## Milestone 4 — Dashboard and "Needs Attention" panel

- Implement `lib/lifecycle/reminders.ts`: pure function that takes a
  contract + today's date and returns whether it's within a reminder
  threshold (60/30/14/7 days per Section 5.2/5.4), and what the "last day to
  act" is given the notice period
- Build the dashboard page: counts by status, list of contracts in
  "Expiring Soon" (computed from Active + reminder thresholds)
- Write tests for `reminders.ts` covering threshold boundaries and
  notice-period back-calculation

**Verify:** Create a few contracts with end dates inside/outside the
reminder windows; confirm the dashboard correctly buckets them.

---

## Milestone 5 — Email reminders via cron

- Set up an email provider (e.g. Resend) — sign up, get API key
- Build `/api/cron/reminders/route.ts`: fetches Active contracts, runs each
  through `lib/lifecycle/reminders.ts`, sends email to the contract owner
  for any due reminder
- Configure Vercel Cron (or equivalent) to hit this route daily
- (Optional) Add a `Reminder` table to record what's been sent, avoiding
  duplicates

**Verify:** Manually trigger the cron route (e.g. via curl) with a contract
whose end date is within a reminder window; confirm the email arrives.

---

## Milestone 6 — File upload for existing contracts

- Add file upload (PDF/Word) to `/contracts/new` and contract detail, stored
  via Supabase Storage, linked via `file_url`
- No AI extraction (Module 2b) — user manually fills in lifecycle fields;
  the upload is just attaching the source document for reference

**Verify:** Can upload a PDF to a contract and download/view it back.

---

## Milestone 7 — Polish for demo/validation

- Empty states, loading states, basic error handling
- Seed script or sample data for demoing
- Basic responsive check (mobile-friendly, per PRD Section 8.1)
- Walk through the full flow once as a new user end-to-end

**Verify:** A first-time user can sign up, create/upload a few contracts,
see the dashboard reflect statuses correctly, and (if applicable) receive a
reminder email — without you intervening.

---

## Milestone 7b — Basic E2E smoke test

Up to this point, verification has been manual (per-milestone walkthroughs).
That's fine while the app is small and changing daily, but the core loop is
now stable enough to be worth locking down with an automated check —
particularly the cron/reminder path (Milestone 5), which is the hardest thing
to manually re-verify ("wait a day and check email" doesn't fit a dev loop).

- Set up Playwright
- Write one smoke test covering the core loop end-to-end:
  1. Sign up a new user (use a throwaway/test email)
  2. Create a contract via the form (set an end date inside the "Expiring
     Soon" window from `lib/lifecycle/reminders.ts`)
  3. Confirm it appears in the contract list and detail page
  4. Change its status (e.g. Draft → Active) and confirm the `StatusEvent`
     history reflects it
  5. Confirm the dashboard's "Needs Attention" panel includes the contract
- Add a way to manually trigger `/api/cron/reminders` with a fixed/mocked
  "today" date (e.g. a query param or env var only enabled outside
  production), so the reminder logic can be exercised in the test without
  waiting on real time or real cron
- Add `npm run test:e2e` to `package.json` and document it in `CLAUDE.md`'s
  Commands section

**Verify:** `npm run test:e2e` runs the full smoke test against a local dev
server and passes. Intentionally break one step (e.g. an invalid status
transition) and confirm the test fails — a passing test that can't fail
isn't testing anything.

**Note:** this is a single smoke test, not a comprehensive E2E suite.
Expanding coverage (multi-workspace isolation, file upload, edge cases in
reminder thresholds) is a "when it hurts" addition post-MVP, not a blocker
here.

---

## After MVP-1: what comes next

Once MVP-1 is validated (real users, or at least a convincing demo), the next
priorities per PRD Section 10.3's Phase 1/2 — re-scoped and re-planned at that
point, not assumed now:

- Bulk upload + AI extraction (Module 2b) — once you're confident in the
  lifecycle data model, since extraction populates the same fields
- Guided AI drafting from a starter template library (Module 2) — requires
  sourcing lawyer-validated templates first (a content/ops task, not just
  engineering)
- E-signature (Module 4)
- WhatsApp notifications (Module 7) — alongside the existing email channel,
  not replacing it
- Team & permissions (Module 9) — if multi-user workspaces become a real need

Do not pull these forward into MVP-1 work without explicitly updating this
roadmap and `docs/CLAUDE.md` first.
