# Milestone 7b — Playwright E2E Smoke Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Playwright E2E smoke test that walks the full happy path: sign up → create contract → view list → view detail → check timeline → status transition → verify dashboard → hit cron endpoint.

**Architecture:** Single `e2e/smoke.spec.ts` file, `playwright.config.ts` at root loads `.env.local` via dotenv and starts `npm run dev` as a webServer. No page-object model needed for a single smoke test — inline Playwright locators throughout.

**Tech Stack:** `@playwright/test`, Chromium only, dotenv for `.env.local` loading, `process.env.CRON_SECRET` for cron auth.

---

### Task 1: Install Playwright and create config

**Files:**
- Modify: `package.json` (add `test:e2e` script, no new deps yet — `@playwright/test` installed via npx in step below)
- Create: `playwright.config.ts`

- [ ] **Step 1: Install `@playwright/test`**

```bash
npm install --save-dev @playwright/test
```

Expected: package.json devDependencies gets `"@playwright/test": "..."`.

- [ ] **Step 2: Run test to verify it fails (no config yet)**

```bash
npx playwright test --list 2>&1 | head -5
```

Expected: error about missing config or no tests found.

- [ ] **Step 3: Install Chromium browser**

```bash
npx playwright install chromium
```

Expected: "Chromium X.X downloaded" message.

- [ ] **Step 4: Create `playwright.config.ts`**

```ts
import { defineConfig, devices } from '@playwright/test'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    port: 3000,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
```

- [ ] **Step 5: Run config check to verify it loads**

```bash
npx playwright test --list 2>&1 | head -10
```

Expected: "No tests found" (config loads, no spec files yet). Any TypeScript error here means the config is malformed — fix before continuing.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json playwright.config.ts
git commit -m "feat: add Playwright + chromium, playwright.config.ts for E2E"
```

---

### Task 2: Write the E2E smoke test

**Files:**
- Create: `e2e/smoke.spec.ts`

The test exercises the full path:
1. Sign up with a unique email
2. Create an ACTIVE-bound contract with end_date 30 days out
3. Verify the contract appears in `/contracts` list
4. Open contract detail, check Status History tab shows "Created as Draft"
5. Transition DRAFT → ACTIVE via sidebar button
6. Verify timeline shows "Draft → Active"
7. Navigate to `/dashboard`, verify contract name in Needs Attention
8. Hit `/api/cron/reminders` with CRON_SECRET, assert `ok: true`

Key implementation notes:
- Unique email and title per run via `Date.now()`
- end_date 30 days from today → inside the 60-day expiry window → appears in Needs Attention after ACTIVE transition
- `Change status to Active` directly applies the transition (no confirmation dialog — that's only for termination)
- After clicking the status button, wait for `networkidle` before asserting timeline
- Cron assertion uses Playwright's `request` fixture (no browser navigation needed)

- [ ] **Step 1: Write the failing test**

Create `e2e/smoke.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

test('smoke: signup → create contract → list → detail → status transition → dashboard → cron', async ({ page, request }) => {
  const ts = Date.now()
  const email = `smoke-${ts}@example.com`
  const password = 'TestPassword123!'
  const contractTitle = `Smoke Contract ${ts}`

  const today = new Date()
  const effectiveDate = today.toISOString().split('T')[0]
  const endDate = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  // 1. Sign up
  await page.goto('/signup')
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.click('button[type="submit"]')
  await page.waitForURL('**/dashboard')

  // 2. Create contract
  await page.goto('/contracts/new')
  await page.fill('#title', contractTitle)
  await page.selectOption('#category', 'VENDOR_SUPPLIER')
  await page.fill('#effective_date', effectiveDate)
  await page.fill('#end_date', endDate)
  await page.selectOption('#renewal_type', 'MANUAL')
  await page.fill('#counterparty_name', 'Smoke Test Co')
  await page.selectOption('#counterparty_role', 'VENDOR')
  await page.click('button[type="submit"]')
  await page.waitForURL('**/contracts/**')

  // 3. Verify contract appears in list
  await page.goto('/contracts')
  await expect(page.getByText(contractTitle)).toBeVisible()

  // 4. Navigate back to detail and check Status History tab
  await page.getByText(contractTitle).click()
  await page.waitForURL('**/contracts/**')
  await page.getByRole('button', { name: 'Status History' }).click()
  await expect(page.getByText('Created as Draft')).toBeVisible()

  // 5. Transition DRAFT → ACTIVE
  await page.getByRole('button', { name: 'Change status to Active' }).click()
  await page.waitForLoadState('networkidle')

  // 6. Verify timeline shows the transition (still on Status History tab after refresh)
  await page.getByRole('button', { name: 'Status History' }).click()
  await expect(page.getByText('Draft → Active')).toBeVisible()

  // 7. Dashboard Needs Attention — contract must now be ACTIVE with end_date 30 days out
  await page.goto('/dashboard')
  await expect(page.getByText(contractTitle)).toBeVisible()

  // 8. Cron endpoint
  const cronSecret = process.env.CRON_SECRET ?? ''
  const res = await request.get('/api/cron/reminders', {
    headers: { Authorization: `Bearer ${cronSecret}` },
  })
  expect(res.ok()).toBe(true)
  const json = await res.json()
  expect(json.ok).toBe(true)
})
```

- [ ] **Step 2: Run test to verify it fails (dev server not configured yet / Supabase not connected)**

```bash
npx playwright test --reporter=line 2>&1 | tail -20
```

Expected: test runs, then fails because no real Supabase connection in the test environment, OR passes if local Supabase is running. Either way confirms the test is discovered and runs.

If the test passes on first run (local Supabase up) — that's fine, skip directly to Step 4.

- [ ] **Step 3: Verify test is discovered correctly**

```bash
npx playwright test --list
```

Expected: `e2e/smoke.spec.ts › smoke: signup → create contract → ...` appears.

- [ ] **Step 4: Run full test against local dev server**

Prerequisite: local Supabase must be running and `.env.local` must have real values for `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`, and a real (non-placeholder) `CRON_SECRET`.

Set a real CRON_SECRET in `.env.local` if it's still the placeholder:
```
CRON_SECRET=smoke-test-secret-local
```

Then run:
```bash
npx playwright test --reporter=line
```

Expected: 1 passed. If it fails, read the HTML report:
```bash
npx playwright show-report
```

- [ ] **Step 5: Commit**

```bash
git add e2e/smoke.spec.ts
git commit -m "feat: add E2E smoke test (signup → contract → status → dashboard → cron)"
```

---

### Task 3: Wire `test:e2e` into `package.json` and update `CLAUDE.md`

**Files:**
- Modify: `package.json` (add `test:e2e` script)
- Modify: `CLAUDE.md` (update Commands section to confirm `test:e2e` is live)

- [ ] **Step 1: Write the failing test (verify `test:e2e` doesn't exist)**

```bash
npm run test:e2e 2>&1 | head -5
```

Expected: `Missing script: "test:e2e"`.

- [ ] **Step 2: Add `test:e2e` to `package.json`**

In `package.json`, inside the `"scripts"` object, add after the existing `"test"` line:

```json
"test:e2e": "playwright test"
```

- [ ] **Step 3: Run to verify it passes**

```bash
npm run test:e2e -- --reporter=line 2>&1 | tail -5
```

Expected: `1 passed` (or it starts the dev server and runs the test).

- [ ] **Step 4: Update `CLAUDE.md` Commands section**

In `CLAUDE.md`, the Commands section currently says:
```
- `npm run test:e2e` — run Playwright E2E smoke test (added in Milestone 7b)
```

This line already exists — no change needed. Verify it's present:
```bash
grep "test:e2e" CLAUDE.md
```

Expected: the line above is found.

- [ ] **Step 5: Commit**

```bash
git add package.json CLAUDE.md
git commit -m "feat: wire test:e2e script, verify CLAUDE.md command entry"
```

---

## Pre-run checklist

Before running `npm run test:e2e` for the first time:

1. Local Supabase is running (`supabase status` shows all services healthy)
2. `.env.local` has real (non-placeholder) values for all Supabase env vars
3. `CRON_SECRET` in `.env.local` is set to any non-empty string (e.g. `smoke-test-secret-local`)
4. `NEXT_PUBLIC_APP_URL` can remain placeholder for local testing — it's only used in email body links

## Known gap

The smoke test uses `@example.com` email addresses. Supabase email confirmation must be **disabled** for the signup step to redirect directly to `/dashboard`. This is already the case for local dev (noted in Milestone 1 known issues). Re-enable email confirmation before production.
