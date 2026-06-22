# Contractly

B2B contract lifecycle management for Nigerian SMEs. Contractly gives small businesses a central repository for their contracts, an explicit status engine to track where every agreement stands, and automated renewal reminders so nothing slips through the cracks.

**Live:** https://contractly-chi.vercel.app

---

## What's built (MVP-1)

- **Auth** — email/password signup and login via Supabase Auth
- **Multi-tenant workspaces** — each organisation has its own isolated workspace; data is segregated at the database level via Postgres Row Level Security
- **Contract repository** — create, view, edit, and upload contracts with metadata (counterparty, category, value in NGN, effective/end dates, notice period)
- **Lifecycle status engine** — explicit state machine (Draft → Active → Expiring Soon → Expired, plus Pending Signature and Terminated); every transition is logged with a timestamp and trigger
- **Status dashboard** — overview of contract counts by status and a "Needs Attention" panel surfacing contracts expiring within 30 days
- **Renewal reminders** — Vercel Cron job hits `/api/cron/reminders` daily and sends email notifications via Resend for contracts approaching expiry

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, TypeScript) |
| Styling | Tailwind CSS |
| Database | PostgreSQL via Supabase |
| ORM | Prisma |
| Auth | Supabase Auth |
| File storage | Supabase Storage |
| Email | Resend |
| Reminder scheduling | Vercel Cron → `/api/cron/reminders` |
| Hosting | Vercel (app) + Supabase (DB/auth/storage) |

See `docs/STACK.md` for the rationale behind each choice.

## Local development

### Prerequisites

- Node.js 20+
- A Supabase project (DB + Auth + Storage)
- A Resend API key (for email reminders)

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Pull environment variables from Vercel (if linked)
vercel env pull .env.local

# Or copy the template and fill in values manually
cp .env .env.local

# 3. Apply database migrations
npx prisma migrate dev

# 4. (Optional) Seed demo data
SEED_USER_ID=<your-supabase-user-uuid> npx tsx prisma/seed.ts

# 5. Start the dev server
npm run dev
```

Open http://localhost:3000.

### Environment variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | Prisma connection string (Supabase pooler URL) |
| `DIRECT_URL` | Direct Postgres URL for migrations |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side only) |
| `RESEND_API_KEY` | Resend API key for reminder emails |
| `CRON_SECRET` | Secret to authenticate the cron route |
| `NEXT_PUBLIC_APP_URL` | Full app URL (e.g. `http://localhost:3000`) |

## Commands

```bash
npm run dev           # start dev server
npm run build         # production build
npm run lint          # lint
npm run test          # unit tests (Jest)
npm run test:watch    # unit tests in watch mode
npm run test:coverage # coverage report
npm run test:e2e      # Playwright E2E smoke test
npx prisma migrate dev   # run DB migrations
npx prisma studio        # inspect DB in browser
```

## Project structure

```
app/
  (auth)/         # login + signup pages
  (dashboard)/    # dashboard, contracts, calendar, team
  api/
    cron/         # reminder cron route
    health/       # health check
lib/
  lifecycle/      # status state machine + reminder logic
  supabase/       # Supabase client helpers
prisma/
  schema.prisma   # data model (source of truth)
  migrations/     # migration history
  seed.ts         # demo data seeder
docs/
  PRD.md          # full product requirements
  ROADMAP.md      # milestone sequencing
  STACK.md        # stack rationale
  ARCHITECTURE.md # architecture rules
```

## Architecture notes

- **Lifecycle logic** lives in `lib/lifecycle/` as an explicit state machine — status is never inferred ad-hoc from dates. Every transition is written to a `StatusEvent` table.
- **Multi-tenant isolation** is enforced via Postgres RLS at the database level, not just application checks.
- **Currency** is stored as integers in kobo and displayed as naira. Never floats.
- **Dates** are stored in UTC and displayed in WAT (Africa/Lagos).
- API routes and Server Actions are the only code that imports Prisma directly — UI components do not.

## What's out of scope for MVP-1

AI drafting, e-signature, contract redlining, WhatsApp notifications, lawyer review network, accounting integrations, and granular team permissions are all deferred. See `docs/PRD.md` for the full roadmap and `CLAUDE.md` for the working conventions that govern what gets built and when.
