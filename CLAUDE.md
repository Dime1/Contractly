# CLAUDE.md — Contractly MVP-1

This file is read automatically by Claude Code at the start of every session.
It is the source of truth for how this project is built. If something here
conflicts with a request mid-session, flag the conflict before proceeding.

## What we're building (MVP-1 scope)

Contractly is a B2B contract lifecycle management tool for Nigerian SMEs.
MVP-1 is a **narrow validation slice**, not the full PRD. It exists to prove
the core wedge: a contract repository with an explicit lifecycle status engine
and renewal reminders.

**In scope for MVP-1:**
- Auth (signup/login) and multi-tenant workspaces
- Contract repository (CRUD, file upload, basic metadata)
- Lifecycle status state machine (Section 5.2 of the PRD)
- Status dashboard + "Needs Attention" panel
- Renewal reminder scheduling (email only)
- Basic role: every workspace member can do everything for now (no granular
  permissions yet — that's Module 9, deferred)

**Explicitly OUT of scope for MVP-1** (do not build, even if asked casually —
flag it and confirm first):
- AI-assisted drafting / clause assembly (Module 2)
- Contract upload AI extraction / OCR (Module 2b)
- E-signature (Module 4)
- Collaboration/redlining (Module 3)
- WhatsApp integration (Module 7)
- Lawyer Review Network (Module 6)
- Contractly Connect (B2C marketplace, Section 7)
- Accounting/CAC/calendar integrations (Module 10)
- Reporting & analytics beyond the basic dashboard (Module 8)
- Team & permissions beyond "any member can do anything" (Module 9)

See `docs/PRD.md` for the full product vision and `docs/ROADMAP.md` for how
these get sequenced after MVP-1.

## Stack

See `docs/STACK.md` for full rationale. Summary:

- **Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS
- **Database:** PostgreSQL via Supabase
- **ORM:** Prisma
- **Auth:** Supabase Auth (email/password + magic link)
- **Reminder jobs:** Vercel Cron (or Supabase scheduled Edge Function) hitting
  a `/api/cron/reminders` route
- **Hosting:** Vercel (app) + Supabase (DB/auth/storage)

Do not introduce new major dependencies (a new DB, a new auth provider, a
state management library, etc.) without flagging it first — these are
deliberate choices, not defaults to override.

## Architecture rules

See `docs/ARCHITECTURE.md` for the full layout. Key rules:

1. **Lifecycle logic lives in `lib/lifecycle/`** as an explicit state machine,
   not inferred from dates ad-hoc. Every status transition must be logged to
   a `StatusEvent` table with timestamp and trigger (system vs. user).
2. **Multi-tenant isolation** is enforced via Supabase Row Level Security
   (RLS) policies at the database level, not just application-layer checks.
   Every table with workspace-scoped data must have RLS enabled.
3. **API routes / Server Actions** are the only place that talk to Prisma
   directly. UI components do not import Prisma.
4. **Reminder scheduling** is a pure function over contract data (given a
   contract + today's date, compute what reminders are due) so it can be
   tested without a real scheduler, called from the cron route.

## Conventions

- TypeScript strict mode. No `any` without a comment explaining why.
- File/folder naming: kebab-case for files, PascalCase for React components.
- Prisma schema is the source of truth for data shape — update it first, then
  run migrations, then update types/queries.
- Currency values stored as integers (kobo), displayed as naira. Never store
  currency as float.
- Dates stored in UTC, displayed in WAT (Africa/Lagos).
- Every new contract status transition must have a corresponding test in
  `lib/lifecycle/__tests__/`.

## Commands

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run lint` — lint
- `npm run test` — run unit tests
- `npm run test:e2e` — run Playwright E2E smoke test (added in Milestone 7b)
- `npx prisma migrate dev` — run migrations locally
- `npx prisma studio` — inspect DB

(Confirm these match `package.json` once scaffolded — update this section if
they differ.)

## Working process

- For any non-trivial feature, use Plan Mode first. Reference the relevant
  PRD section number in the plan so it's traceable back to the spec.
- After each milestone in `docs/ROADMAP.md` is built, it should be run and
  manually verified before starting the next one.
- If a request would pull in an out-of-scope module (see above), pause and
  confirm with the user rather than building it "while we're at it."
- When the PRD and a practical MVP simplification conflict (e.g. PRD says
  multi-currency, MVP only needs NGN), default to the MVP simplification but
  note it as a known gap rather than silently dropping it.
