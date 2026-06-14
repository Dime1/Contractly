# STACK.md — Contractly MVP-1

This document records the technology choices for MVP-1 and the reasoning
behind them, so future decisions (by you, future-you, or Claude) can be made
consistently with the original intent.

## Decision summary

| Layer | Choice | Alternatives considered |
| --- | --- | --- |
| Frontend framework | Next.js (App Router, TypeScript) | Remix, plain Vite + React |
| Styling | Tailwind CSS | CSS Modules, styled-components |
| Backend | Next.js API routes / Server Actions | Separate Express/Fastify API |
| Database | PostgreSQL (via Supabase) | MongoDB, PlanetScale (MySQL) |
| ORM | Prisma | Drizzle, raw SQL |
| Auth | Supabase Auth | Auth0, Clerk, NextAuth |
| File storage | Supabase Storage | S3 directly, Cloudinary |
| Reminder scheduling | Vercel Cron → API route | Dedicated job queue (Inngest, BullMQ) |
| Hosting | Vercel + Supabase | Railway, Fly.io, self-hosted VPS |

## Rationale

### Next.js + TypeScript

Single framework covers both the UI and the API layer, which keeps MVP-1
simple — no separate backend repo or deployment to manage. TypeScript is
non-negotiable given the financial/legal nature of the data (contract values,
dates, statuses) — type safety catches a meaningful class of bugs here.
Next.js also has the deepest training-data coverage of any frontend framework,
which matters when most of the code is being written by an AI agent: fewer
unfamiliar-API errors, more idiomatic output.

### Tailwind CSS

Fast to iterate with, no separate stylesheet management, and works well in
component-driven AI-generated code. Low risk, well understood.

### PostgreSQL via Supabase (not a separate Postgres + separate auth)

The PRD's multi-tenant data isolation requirement (Section 8.1) maps directly
onto Postgres **Row Level Security (RLS)**, which Supabase exposes natively
and which Prisma can work alongside. Bundling DB + Auth + Storage in one
service removes a whole category of "how do these three services talk to each
other" integration work that MVP-1 doesn't need yet. Supabase's free tier is
generous enough for development and an initial demo/validation phase.

**Postgres over MongoDB:** Contract records are structurally relational
(contracts → counterparties, contracts → status events, workspaces → users)
with the kind of integrity constraints (a contract must belong to exactly one
workspace, status transitions must reference a valid prior state) that a
relational DB enforces naturally. The PRD's emphasis on auditability (Section
8.4 — every status transition logged) also fits a relational audit-log table
better than a document store.

### Prisma

Type-safe queries that match the TypeScript-everywhere approach, a schema file
that doubles as living documentation of the data model, and a migration
workflow that's easy to reason about. Drizzle is a reasonable alternative but
Prisma's tooling (Prisma Studio, migration history) is more mature for a team
that includes non-database-experts reviewing the schema.

### Supabase Auth

Maps directly onto the workspace model: a user signs up, creates or joins a
workspace, and RLS policies key off `auth.uid()`. Avoids paying for or
integrating a separate auth provider (Auth0/Clerk) for a feature set
(email/password, magic link) that Supabase Auth covers out of the box.

### Reminder scheduling: Vercel Cron, not a job queue (yet)

Section 8.4 of the PRD specifies "a reliable job-scheduling system capable of
handling per-contract, per-tenant reminder schedules at scale, with retry
logic." That's a real eventual requirement, but for MVP-1 (validation, not
scale), a cron-triggered route that scans contracts for due reminders and
sends emails is sufficient and dramatically simpler to build and debug. The
reminder *calculation* logic is written as a pure function
(`lib/lifecycle/reminders.ts`) precisely so it can be lifted into a proper job
queue (Inngest, BullMQ, etc.) later without rewriting the business logic —
only the trigger mechanism changes.

### Hosting: Vercel + Supabase

Both have workable free tiers for development and early demo use, both scale
to production without a re-platform, and both integrate with each other
cleanly. Naira billing (Paystack/Flutterwave, Section 8.1) is a payment
integration concern, separate from infrastructure hosting — it doesn't
constrain where the app itself runs.

## What's deliberately deferred (and why)

- **WhatsApp Business API** (Module 7): requires Meta template approval
  (days-long lead time per Section 8.5) and is a notification channel, not
  core product logic. Email fallback (also specified in 8.5) is the MVP-1
  channel; WhatsApp slots in later without changing the reminder logic.
- **E-signature** (Module 4): significant compliance surface (Evidence Act
  2011, audit trail requirements per Section 8.3). Out of scope until the
  lifecycle engine itself is validated.
- **AI drafting/extraction** (Modules 2, 2b): the PRD treats these as
  architecturally constrained (Section 8.2) and lawyer-validated — building
  this prematurely risks both the regulatory guardrail and significant scope
  creep before the core wedge is proven.
- **Dedicated job queue:** see above — upgrade path is clear, not needed yet.

## Revisiting this document

If MVP-1 validates and the project moves toward Phase 1/2 of the PRD roadmap
(Section 10.3), revisit this file before adding: a job queue, e-signature
provider, WhatsApp Cloud API, and payment gateway. Each of those is a real
architectural decision deserving its own evaluation, not a default add-on.
