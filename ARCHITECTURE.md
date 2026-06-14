# ARCHITECTURE.md — Contractly MVP-1

This document describes the system architecture for MVP-1: components, data
flow, folder structure, and the data model. It is intentionally high-level —
implementation details belong in code and comments, not here.

## 1. System overview

MVP-1 is a single Next.js application with three logical layers:

```
┌─────────────────────────────────────────────┐
│              Browser (Next.js UI)            │
│   Dashboard · Contract Repository · Auth     │
└───────────────────┬───────────────────────────┘
                     │ Server Actions / API routes
┌───────────────────▼───────────────────────────┐
│           Application Layer (Next.js)         │
│  ┌─────────────┐  ┌────────────────────────┐ │
│  │ lib/lifecycle│  │ lib/db (Prisma client) │ │
│  │ state machine│  │ workspace-scoped       │ │
│  │ + reminders  │  │ queries                │ │
│  └─────────────┘  └────────────────────────┘ │
│  /api/cron/reminders  (Vercel Cron trigger)   │
└───────────────────┬───────────────────────────┘
                     │
┌───────────────────▼───────────────────────────┐
│                  Supabase                      │
│  Postgres (RLS-enforced) · Auth · Storage      │
└─────────────────────────────────────────────────┘
```

There is no separate backend service for MVP-1. All business logic runs
inside the Next.js app (API routes and Server Actions), with Supabase
providing the database, authentication, and file storage.

## 2. Folder structure

```
contractly/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── signup/
│   ├── (dashboard)/
│   │   ├── layout.tsx          # workspace shell, nav
│   │   ├── dashboard/
│   │   │   └── page.tsx        # status overview, Needs Attention panel
│   │   ├── contracts/
│   │   │   ├── page.tsx        # repository list, filters
│   │   │   ├── [id]/page.tsx   # contract detail, status, history
│   │   │   └── new/page.tsx    # create contract (manual entry, no AI)
│   │   └── settings/
│   │       └── workspace/page.tsx
│   └── api/
│       ├── contracts/
│       │   └── route.ts        # CRUD endpoints
│       └── cron/
│           └── reminders/route.ts  # scheduled reminder scan
├── lib/
│   ├── lifecycle/
│   │   ├── state-machine.ts    # status transitions, validation
│   │   ├── reminders.ts        # pure function: contract + date -> due reminders
│   │   └── __tests__/
│   ├── db/
│   │   ├── client.ts           # Prisma client singleton
│   │   └── contracts.ts        # workspace-scoped query helpers
│   ├── auth/
│   │   └── session.ts          # Supabase session helpers
│   └── email/
│       └── send-reminder.ts    # email sending (e.g. via Resend)
├── prisma/
│   ├── schema.prisma
│   └── migrations/
└── docs/
    ├── PRD.md
    ├── STACK.md
    ├── ARCHITECTURE.md
    └── ROADMAP.md
```

## 3. Data model

Core entities for MVP-1, derived from PRD Sections 5.2, 5.3, 6.3, and 8.4.

### Workspace
Represents a business (tenant). All contract data belongs to exactly one
workspace.

- `id`, `name`, `created_at`

### WorkspaceMember
Links a Supabase Auth user to a workspace. MVP-1 has no role distinctions
(every member can do everything) — the field exists so it's not a breaking
schema change later.

- `id`, `workspace_id`, `user_id`, `role` (default `"member"`, unused for now)

### Contract
The central entity. Fields map to PRD Section 5.3 (required lifecycle
fields) and Section 6.3 (category taxonomy).

- `id`, `workspace_id`
- `title`
- `category` (enum, from Section 6.3 taxonomy: Vendor/Supplier,
  Client/Customer, Employment, NDA, Lease/Tenancy, etc.)
- `counterparty_id` (FK)
- `status` (enum — see Section 4 below)
- `effective_date`
- `end_date` (nullable — derived from term length if not set directly)
- `term_length_months` (nullable — used to derive end_date if no fixed date)
- `renewal_type` (enum: `manual`, `auto_evergreen`, `fixed_term`, `one_time`)
- `notice_period_days`
- `contract_value_kobo` (nullable integer — stored in kobo, displayed in
  naira)
- `file_url` (nullable — link to uploaded document in Supabase Storage)
- `owner_id` (FK to WorkspaceMember — who gets reminders)
- `created_at`, `updated_at`

### Counterparty
- `id`, `workspace_id`, `name`, `contact_info`, `role` (client, vendor,
  employee, landlord, etc.)

### StatusEvent
Audit log of every status transition, per PRD Section 8.4.

- `id`, `contract_id`, `from_status`, `to_status`, `triggered_by`
  (`"system"` or `"user"`), `triggered_by_user_id` (nullable),
  `note` (nullable — e.g. termination reason), `created_at`

### Reminder (optional for MVP-1, can start as computed-not-stored)
If reminders are computed on the fly by `lib/lifecycle/reminders.ts` from
contract dates, no table is strictly needed for MVP-1. If you want a record
of *what was sent* (to avoid duplicate sends), add:

- `id`, `contract_id`, `reminder_type`, `sent_at`, `channel` (`"email"`)

## 4. Lifecycle status state machine

States, from PRD Section 5.2:

```
Draft → Pending Signature → Active → Expiring Soon → {
  Inactive – Expired,
  Inactive – Terminated,
  Renewed → (new Contract record; this one becomes Inactive – Superseded)
}
Active/any → Archived (user-initiated, side path from most states)
```

Notes:
- **Expiring Soon** is a *display* state layered on top of **Active** (per
  the PRD: "Status remains 'Active' underneath but is visually flagged"). It
  is computed, not stored as a distinct DB value — `lib/lifecycle/reminders.ts`
  determines whether an Active contract is currently "Expiring Soon" based on
  the configured alert windows (default 60/30/14/7 days).
- Every transition between *stored* statuses must write a `StatusEvent` row.
- MVP-1 implements e-signature as a manual status change for now (no actual
  e-sign flow) — a contract can be marked "Active" by the user once they
  confirm it's fully signed elsewhere. This is a known simplification; flag
  it in any plan that touches signing flows.

## 5. Multi-tenant isolation

Every table containing workspace-scoped data (`Contract`, `Counterparty`,
`StatusEvent`, `WorkspaceMember`) has Row Level Security enabled in Supabase,
with policies that check the requesting user's workspace membership. This is
the primary isolation mechanism — application-layer checks are a secondary
defense, not the primary one.

## 6. Reminder flow

1. Vercel Cron triggers `/api/cron/reminders` on a daily schedule.
2. The route fetches all Active contracts across all workspaces.
3. For each contract, `lib/lifecycle/reminders.ts` (pure function) computes
   whether any reminder threshold (60/30/14/7 days, or notice-period-based
   "last day to act") is crossed today.
4. Due reminders are sent via email (`lib/email/send-reminder.ts`) to the
   contract's `owner`.
5. (Optional) A `Reminder` row is written to prevent duplicate sends.

This keeps the actual scheduling infrastructure (Vercel Cron) thin and the
business logic (what counts as "due") testable in isolation.

## 7. What this architecture deliberately does not cover

Per `docs/STACK.md` and `docs/CLAUDE.md`, the following are out of scope and
therefore absent from this architecture: AI drafting/extraction pipeline,
e-signature provider integration, WhatsApp Cloud API, OCR, lawyer review
network, Connect marketplace, accounting/CAC/calendar integrations, and
granular role-based permissions. When MVP-1 is validated and the roadmap
moves to Phase 1 (per `docs/ROADMAP.md`), this document should be revisited
and extended — not retrofitted under time pressure.
