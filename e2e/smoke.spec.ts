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

  // 3. Verify contract appears in list (Drafts tab — new contracts start as DRAFT)
  await page.goto('/contracts')
  await page.getByRole('button', { name: 'Drafts' }).click()
  await expect(page.locator('table').getByText(contractTitle)).toBeVisible()

  // 4. Navigate back to detail and check Status History tab
  await page.locator('table').getByText(contractTitle).click()
  await page.waitForURL('**/contracts/**')
  await page.getByRole('button', { name: 'Status History' }).click()
  await expect(page.getByText('Created as Draft')).toBeVisible()

  // 5. Transition DRAFT → ACTIVE
  await page.getByRole('button', { name: 'Change status to Active' }).click()
  // Wait for router.refresh() to complete — button disappears once ACTIVE (no transition back to ACTIVE exists)
  await expect(page.getByRole('button', { name: 'Change status to Active' })).not.toBeVisible()

  // 6. Verify timeline shows the transition (still on Status History tab after refresh)
  await page.getByRole('button', { name: 'Status History' }).click()
  await expect(page.getByText('Draft → Active')).toBeVisible()

  // 7. Dashboard Needs Attention — contract must now be ACTIVE with end_date 30 days out
  await page.goto('/dashboard')
  await expect(page.getByTestId('priority-actions').getByText(contractTitle)).toBeVisible()

  // 8. Cron endpoint
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) throw new Error('CRON_SECRET env var is required for smoke test')
  const res = await request.get('/api/cron/reminders', {
    headers: { Authorization: `Bearer ${cronSecret}` },
  })
  expect(res.ok()).toBe(true)
  const json = await res.json()
  expect(json.ok).toBe(true)
})
