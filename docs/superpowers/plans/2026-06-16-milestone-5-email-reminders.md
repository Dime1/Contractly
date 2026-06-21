# Milestone 5 — Email Reminders via Cron Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the existing `getReminderInfo` lifecycle logic to a daily cron job that sends Resend emails to contract owners for any due reminder type, with a `Reminder` table preventing duplicate sends.

**Architecture:** A pure `getRemindersToSend` function determines which reminder types (DAYS_60/30/7, NOTICE_PERIOD) to fire for a contract given what's already been recorded; the cron route fetches active contracts, calls that function, sends emails via Resend, and records each sent reminder with `@@unique([contractId, reminderType])` for exactly-once semantics.

**Tech Stack:** Resend SDK (`resend` npm package), Prisma `Reminder` model, Next.js Route Handler at `/api/cron/reminders`, Vercel Cron (`vercel.json`), Supabase Admin client for user email lookup.

---

## File Map

| Path | Status | Responsibility |
|------|--------|---------------|
| `prisma/schema.prisma` | Modify | Add `ReminderType` enum + `Reminder` model |
| `lib/lifecycle/reminder-scheduler.ts` | Create | Pure `getRemindersToSend` function |
| `lib/lifecycle/__tests__/reminder-scheduler.test.ts` | Create | 9 tests for scheduler |
| `lib/email/resend.ts` | Create | `sendReminderEmail` Resend helper |
| `lib/email/__tests__/resend.test.ts` | Create | 4 tests for email helper (mocked) |
| `app/api/cron/reminders/route.ts` | Create | Cron route handler with CRON_SECRET auth |
| `app/api/cron/reminders/__tests__/route.test.ts` | Create | 5 tests for cron route |
| `vercel.json` | Create | Cron schedule `0 7 * * *` |
| `.env.local` | Modify | Add `RESEND_API_KEY`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL` |

---

## Task 1: Add `Reminder` Prisma model

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add `ReminderType` enum and `Reminder` model to schema**

Open `prisma/schema.prisma`. Add the enum after `RenewalType` and the model after `StatusEvent`. Also add `reminders Reminder[]` to `Contract`.

```prisma
enum ReminderType {
  DAYS_60
  DAYS_30
  DAYS_7
  NOTICE_PERIOD
}
```

```prisma
model Reminder {
  id           String       @id @default(cuid())
  contractId   String       @map("contract_id")
  reminderType ReminderType @map("reminder_type")
  sentAt       DateTime     @default(now()) @map("sent_at")

  contract     Contract     @relation(fields: [contractId], references: [id], onDelete: Cascade)

  @@unique([contractId, reminderType])
  @@index([contractId])
  @@map("reminders")
}
```

In the `Contract` model, add after `statusEvents StatusEvent[]`:
```prisma
  reminders    Reminder[]
```

- [ ] **Step 2: Run migration**

```bash
npx prisma migrate dev --name add_reminders
```

Expected output: `The following migration(s) have been created and applied ... 20260616XXXXXX_add_reminders`

- [ ] **Step 3: Verify Prisma client regenerated**

```bash
npx prisma generate
```

Expected: no errors. The `ReminderType` enum and `prisma.reminder` should now be importable from `@prisma/client`.

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat: add Reminder model with ReminderType enum for deduplication"
```

---

## Task 2: `getRemindersToSend` pure function (TDD)

**Files:**
- Create: `lib/lifecycle/__tests__/reminder-scheduler.test.ts`
- Create: `lib/lifecycle/reminder-scheduler.ts`

- [ ] **Step 1: Write failing tests**

Create `lib/lifecycle/__tests__/reminder-scheduler.test.ts`:

```ts
import { getRemindersToSend } from '../reminder-scheduler'
import type { ReminderType } from '@prisma/client'

const noneAlreadySent = new Set<ReminderType>()
// Fixed today so tests never depend on the system clock
const today = new Date('2026-01-01T12:00:00Z')

describe('getRemindersToSend', () => {
  it('returns [] for non-ACTIVE contract', () => {
    const result = getRemindersToSend(
      { status: 'DRAFT', endDate: '2026-02-01', noticePeriodDays: 30 },
      noneAlreadySent,
      today
    )
    expect(result).toEqual([])
  })

  it('returns [] for ACTIVE contract with no endDate', () => {
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: null, noticePeriodDays: 30 },
      noneAlreadySent,
      today
    )
    expect(result).toEqual([])
  })

  it('returns [] when more than 60 days away', () => {
    // Jan 1 + 90 days = Apr 1
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-04-01', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toEqual([])
  })

  it('includes DAYS_60 but not DAYS_30 when 55 days away', () => {
    // Jan 1 to Feb 25 = 55 days; 0-day notice so no NOTICE_PERIOD
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-02-25', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('DAYS_60')
    expect(result).not.toContain('DAYS_30')
  })

  it('includes DAYS_30 but not DAYS_7 when 25 days away', () => {
    // Jan 1 to Jan 26 = 25 days; 0-day notice
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-26', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('DAYS_60')
    expect(result).toContain('DAYS_30')
    expect(result).not.toContain('DAYS_7')
  })

  it('includes DAYS_7 when 5 days away', () => {
    // Jan 1 to Jan 6 = 5 days; 0-day notice
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-06', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('DAYS_60')
    expect(result).toContain('DAYS_30')
    expect(result).toContain('DAYS_7')
  })

  it('excludes already-sent types', () => {
    // 25 days away; DAYS_60 already sent
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-26', noticePeriodDays: 0 },
      new Set<ReminderType>(['DAYS_60']),
      today
    )
    expect(result).not.toContain('DAYS_60')
    expect(result).toContain('DAYS_30')
  })

  it('returns [] when all applicable types already sent', () => {
    // 25 days away with 0-day notice: only DAYS_60 and DAYS_30 apply
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-26', noticePeriodDays: 0 },
      new Set<ReminderType>(['DAYS_60', 'DAYS_30']),
      today
    )
    expect(result).toEqual([])
  })

  it('includes NOTICE_PERIOD when notice deadline is within 7 days', () => {
    // endDate = Feb 1 (31 days away), noticePeriodDays = 30
    // lastDayToAct = Feb 1 - 30 days = Jan 2 (1 day away) → noticePeriodDueSoon = true
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-02-01', noticePeriodDays: 30 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('NOTICE_PERIOD')
  })

  it('excludes NOTICE_PERIOD when already sent', () => {
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-02-01', noticePeriodDays: 30 },
      new Set<ReminderType>(['NOTICE_PERIOD']),
      today
    )
    expect(result).not.toContain('NOTICE_PERIOD')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx jest lib/lifecycle/__tests__/reminder-scheduler.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../reminder-scheduler'`

- [ ] **Step 3: Implement the function**

Create `lib/lifecycle/reminder-scheduler.ts`:

```ts
import { getReminderInfo, type ContractForReminder } from './reminders'
import type { ReminderType } from '@prisma/client'

export function getRemindersToSend(
  contract: ContractForReminder,
  alreadySent: Set<ReminderType>,
  today: Date
): ReminderType[] {
  const info = getReminderInfo(contract, today)
  if (!info) return []

  const toSend: ReminderType[] = []
  if (info.isWithin60Days && !alreadySent.has('DAYS_60')) toSend.push('DAYS_60')
  if (info.isWithin30Days && !alreadySent.has('DAYS_30')) toSend.push('DAYS_30')
  if (info.isWithin7Days && !alreadySent.has('DAYS_7')) toSend.push('DAYS_7')
  if (info.noticePeriodDueSoon && !alreadySent.has('NOTICE_PERIOD')) toSend.push('NOTICE_PERIOD')

  return toSend
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest lib/lifecycle/__tests__/reminder-scheduler.test.ts --no-coverage
```

Expected: 9 tests passing.

- [ ] **Step 5: Run full test suite to confirm no regressions**

```bash
npm test -- --no-coverage
```

Expected: all tests passing (previously 75, now 84).

- [ ] **Step 6: Commit**

```bash
git add lib/lifecycle/reminder-scheduler.ts lib/lifecycle/__tests__/reminder-scheduler.test.ts
git commit -m "feat: add getRemindersToSend pure function with deduplication"
```

---

## Task 3: Resend email helper (TDD)

**Files:**
- Create: `lib/email/__tests__/resend.test.ts`
- Create: `lib/email/resend.ts`

- [ ] **Step 1: Install the Resend SDK**

```bash
npm install resend
```

Expected: `resend` added to `dependencies` in `package.json`.

- [ ] **Step 2: Write failing tests**

Create `lib/email/__tests__/resend.test.ts`:

```ts
const mockSend = jest.fn()

jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send: mockSend },
  })),
}))

import { sendReminderEmail } from '../resend'

beforeEach(() => {
  mockSend.mockResolvedValue({ data: { id: 'email-123' }, error: null })
})

const baseParams = {
  to: 'owner@example.com',
  contractTitle: 'Office Lease',
  counterpartyName: 'Acme Corp',
  daysUntilExpiry: 25,
  reminderType: 'DAYS_30' as const,
  contractUrl: 'https://app.contractly.ng/contracts/ct-1',
}

describe('sendReminderEmail', () => {
  it('sends email with correct recipient and subject for DAYS_30', async () => {
    await sendReminderEmail(baseParams)
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        subject: expect.stringContaining('30 days'),
      })
    )
  })

  it('sends from onboarding@resend.dev', async () => {
    await sendReminderEmail(baseParams)
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.stringContaining('onboarding@resend.dev') })
    )
  })

  it('uses "7 days" label for DAYS_7', async () => {
    await sendReminderEmail({ ...baseParams, reminderType: 'DAYS_7', daysUntilExpiry: 5 })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining('7 days') })
    )
  })

  it('uses "notice deadline" label for NOTICE_PERIOD', async () => {
    await sendReminderEmail({ ...baseParams, reminderType: 'NOTICE_PERIOD', daysUntilExpiry: 31 })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ subject: expect.stringContaining('notice deadline') })
    )
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx jest lib/email/__tests__/resend.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../resend'`

- [ ] **Step 4: Implement the helper**

Create `lib/email/resend.ts`:

```ts
import { Resend } from 'resend'
import type { ReminderType } from '@prisma/client'

const resend = new Resend(process.env.RESEND_API_KEY)

const LABELS: Record<ReminderType, string> = {
  DAYS_60: '60 days',
  DAYS_30: '30 days',
  DAYS_7: '7 days',
  NOTICE_PERIOD: 'your notice deadline',
}

type SendReminderEmailParams = {
  to: string
  contractTitle: string
  counterpartyName: string
  daysUntilExpiry: number
  reminderType: ReminderType
  contractUrl: string
}

export async function sendReminderEmail(params: SendReminderEmailParams): Promise<void> {
  const label = LABELS[params.reminderType]
  await resend.emails.send({
    from: 'Contractly <onboarding@resend.dev>',
    to: params.to,
    subject: `Action required: "${params.contractTitle}" expires in ${label}`,
    html: `
      <p>Hi,</p>
      <p>Your contract <strong>${params.contractTitle}</strong> with ${params.counterpartyName}
      expires in <strong>${label}</strong> (${params.daysUntilExpiry} days).</p>
      <p><a href="${params.contractUrl}">View contract →</a></p>
      <p>— Contractly</p>
    `,
  })
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
npx jest lib/email/__tests__/resend.test.ts --no-coverage
```

Expected: 4 tests passing.

- [ ] **Step 6: Run full test suite**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 7: Commit**

```bash
git add lib/email/resend.ts lib/email/__tests__/resend.test.ts package.json package-lock.json
git commit -m "feat: add sendReminderEmail Resend helper"
```

---

## Task 4: Cron route handler (TDD)

**Files:**
- Create: `app/api/cron/reminders/__tests__/route.test.ts`
- Create: `app/api/cron/reminders/route.ts`

- [ ] **Step 1: Write failing tests**

Create `app/api/cron/reminders/__tests__/route.test.ts`:

```ts
import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/client'
import { createClient } from '@supabase/supabase-js'
import { getRemindersToSend } from '@/lib/lifecycle/reminder-scheduler'
import { getReminderInfo } from '@/lib/lifecycle/reminders'
import { sendReminderEmail } from '@/lib/email/resend'

const mockGetUserById = jest.fn()

jest.mock('@/lib/db/client', () => ({
  prisma: {
    contract: { findMany: jest.fn() },
    reminder: { create: jest.fn() },
  },
}))

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn().mockReturnValue({
    auth: { admin: { getUserById: jest.fn() } },
  }),
}))

jest.mock('@/lib/lifecycle/reminder-scheduler')
jest.mock('@/lib/lifecycle/reminders')
jest.mock('@/lib/email/resend')

process.env.CRON_SECRET = 'test-secret'
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key'
process.env.NEXT_PUBLIC_APP_URL = 'https://app.contractly.ng'

function makeReq(secret = 'test-secret'): NextRequest {
  return new NextRequest('http://localhost/api/cron/reminders', {
    headers: { authorization: `Bearer ${secret}` },
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createClient).mockReturnValue({
    auth: { admin: { getUserById: mockGetUserById } },
  } as unknown as ReturnType<typeof createClient>)
})

describe('GET /api/cron/reminders', () => {
  it('returns 401 when Authorization header is missing', async () => {
    const { GET } = await import('../route')
    const req = new NextRequest('http://localhost/api/cron/reminders')
    const res = await GET(req)
    expect(res.status).toBe(401)
  })

  it('returns 401 when secret is wrong', async () => {
    const { GET } = await import('../route')
    const res = await GET(makeReq('wrong-secret'))
    expect(res.status).toBe(401)
  })

  it('returns ok with sent=0 when no contracts', async () => {
    const { GET } = await import('../route')
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    const res = await GET(makeReq())
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, sent: 0, errors: 0 })
  })

  it('sends email and records reminder for a due contract', async () => {
    const { GET } = await import('../route')
    const contract = {
      id: 'ct-1', title: 'Office Lease', status: 'ACTIVE',
      endDate: new Date('2026-07-01'), noticePeriodDays: 30,
      counterparty: { name: 'Acme Corp' },
      owner: { userId: 'user-1' },
      reminders: [],
    }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    jest.mocked(getRemindersToSend).mockReturnValue(['DAYS_30'])
    jest.mocked(getReminderInfo).mockReturnValue({ daysUntilExpiry: 15 } as never)
    mockGetUserById.mockResolvedValue({ data: { user: { email: 'owner@example.com' } } })
    jest.mocked(prisma.reminder.create).mockResolvedValue({} as never)
    jest.mocked(sendReminderEmail).mockResolvedValue(undefined)

    const res = await GET(makeReq())
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, sent: 1, errors: 0 })
    expect(sendReminderEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'owner@example.com',
        contractTitle: 'Office Lease',
        reminderType: 'DAYS_30',
      })
    )
    expect(prisma.reminder.create).toHaveBeenCalledWith({
      data: { contractId: 'ct-1', reminderType: 'DAYS_30' },
    })
  })

  it('counts errors and continues when email send fails', async () => {
    const { GET } = await import('../route')
    const contract = {
      id: 'ct-1', title: 'Office Lease', status: 'ACTIVE',
      endDate: new Date('2026-07-01'), noticePeriodDays: 30,
      counterparty: { name: 'Acme Corp' },
      owner: { userId: 'user-1' },
      reminders: [],
    }
    jest.mocked(prisma.contract.findMany).mockResolvedValue([contract] as never)
    jest.mocked(getRemindersToSend).mockReturnValue(['DAYS_30'])
    jest.mocked(getReminderInfo).mockReturnValue({ daysUntilExpiry: 15 } as never)
    mockGetUserById.mockResolvedValue({ data: { user: { email: 'owner@example.com' } } })
    jest.mocked(sendReminderEmail).mockRejectedValue(new Error('Resend API error'))

    const res = await GET(makeReq())
    expect(await res.json()).toEqual({ ok: true, sent: 0, errors: 1 })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx jest app/api/cron/reminders/__tests__/route.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../route'`

- [ ] **Step 3: Implement the route**

Create `app/api/cron/reminders/route.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { prisma } from '@/lib/db/client'
import { getRemindersToSend } from '@/lib/lifecycle/reminder-scheduler'
import { getReminderInfo } from '@/lib/lifecycle/reminders'
import { sendReminderEmail } from '@/lib/email/resend'
import type { ReminderType } from '@prisma/client'

export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization')
  if (!auth || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let today = new Date()
  if (process.env.NODE_ENV !== 'production') {
    const todayParam = req.nextUrl.searchParams.get('today')
    if (todayParam) {
      const parsed = new Date(todayParam)
      if (!isNaN(parsed.getTime())) today = parsed
    }
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const contracts = await prisma.contract.findMany({
    where: { status: 'ACTIVE', endDate: { not: null } },
    include: {
      counterparty: { select: { name: true } },
      owner: { select: { userId: true } },
      reminders: { select: { reminderType: true } },
    },
  })

  let sent = 0
  let errors = 0

  for (const contract of contracts) {
    const contractForReminder = {
      status: contract.status,
      endDate: contract.endDate!.toISOString(),
      noticePeriodDays: contract.noticePeriodDays,
    }
    const alreadySent = new Set<ReminderType>(contract.reminders.map(r => r.reminderType))
    const toSend = getRemindersToSend(contractForReminder, alreadySent, today)
    if (toSend.length === 0) continue

    const { data: userData } = await supabaseAdmin.auth.admin.getUserById(contract.owner.userId)
    if (!userData?.user?.email) continue

    const info = getReminderInfo(contractForReminder, today)
    if (!info) continue

    const contractUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/contracts/${contract.id}`

    for (const reminderType of toSend) {
      try {
        await sendReminderEmail({
          to: userData.user.email,
          contractTitle: contract.title,
          counterpartyName: contract.counterparty.name,
          daysUntilExpiry: info.daysUntilExpiry,
          reminderType,
          contractUrl,
        })
        await prisma.reminder.create({ data: { contractId: contract.id, reminderType } })
        sent++
      } catch (e) {
        console.error(`[cron/reminders] Failed for contract ${contract.id}, type ${reminderType}:`, e)
        errors++
      }
    }
  }

  return NextResponse.json({ ok: true, sent, errors })
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest app/api/cron/reminders/__tests__/route.test.ts --no-coverage
```

Expected: 5 tests passing.

- [ ] **Step 5: Run full test suite**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 6: Run build to confirm TypeScript is clean**

```bash
npm run build
```

Expected: build succeeds with no TypeScript errors.

- [ ] **Step 7: Commit**

```bash
git add app/api/cron/reminders/route.ts app/api/cron/reminders/__tests__/route.test.ts
git commit -m "feat: add /api/cron/reminders route with CRON_SECRET auth"
```

---

## Task 5: Vercel Cron config and env vars

**Files:**
- Create: `vercel.json`
- Modify: `.env.local`

- [ ] **Step 1: Create `vercel.json` with cron schedule**

Create `vercel.json` at the project root:

```json
{
  "crons": [
    {
      "path": "/api/cron/reminders",
      "schedule": "0 7 * * *"
    }
  ]
}
```

`0 7 * * *` = 7:00 AM UTC daily = 8:00 AM WAT (West Africa Time).

Vercel automatically sends `Authorization: Bearer $CRON_SECRET` to the route when it fires — no extra configuration needed beyond setting `CRON_SECRET` in Vercel's environment variables.

- [ ] **Step 2: Add env vars to `.env.local`**

Append these three lines to `.env.local`. Fill in real values:

```
# Resend (get API key from https://resend.com/api-keys)
RESEND_API_KEY=re_...

# Cron auth secret — any random string (e.g. `openssl rand -hex 32`)
CRON_SECRET=replace-with-random-secret

# App URL (used in reminder email links)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

For production (Vercel dashboard), set:
- `RESEND_API_KEY` — production key from Resend
- `CRON_SECRET` — same random secret added to Vercel env vars
- `NEXT_PUBLIC_APP_URL` — your production domain (e.g. `https://contractly.vercel.app`)

- [ ] **Step 3: Run the full test suite one more time**

```bash
npm test -- --no-coverage
```

Expected: all tests passing (should now be ~93 tests total across all suites).

- [ ] **Step 4: Run build**

```bash
npm run build
```

Expected: clean build, no errors.

- [ ] **Step 5: Commit**

```bash
git add vercel.json
git commit -m "feat: add Vercel Cron config for daily reminder job at 7am UTC"
```

Do NOT commit `.env.local` — it contains secrets.

---

## Manual Verification

After completing all tasks, verify end-to-end:

1. Start the dev server: `npm run dev`
2. Sign in and create a contract with:
   - Status: `ACTIVE`
   - End date: ~25 days from today (so DAYS_30 and DAYS_60 windows are crossed)
   - Notice period: 30 days
3. Manually trigger the cron route with a `?today=` override:
   ```bash
   curl -s -H "Authorization: Bearer <your-CRON_SECRET>" \
     "http://localhost:3000/api/cron/reminders?today=$(date +%Y-%m-%d)"
   ```
4. Expected response: `{"ok":true,"sent":2,"errors":0}` (DAYS_60 + DAYS_30)
5. Check your email inbox — two reminder emails should arrive.
6. Trigger again immediately — expected: `{"ok":true,"sent":0,"errors":0}` (already-sent deduplication).

---

## Self-Review Checklist

- [x] **Spec coverage:** ROADMAP Milestone 5 requires: email provider setup ✓, cron route ✓, Vercel Cron config ✓, Reminder table for deduplication ✓
- [x] **No placeholders:** all code blocks are complete and executable
- [x] **Type consistency:** `ReminderType` from `@prisma/client` used consistently across scheduler, email helper, and route; `ContractForReminder` from `lib/lifecycle/reminders.ts` reused unchanged
- [x] **Test design:** each test has a single assertion target; mock setup is explicit; fixed dates prevent flakiness
- [x] **Security:** CRON_SECRET checked on every request; `?today=` override only in non-production; no user input reaches SQL without Prisma parameterization
