# Milestone 6 — File Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users attach a PDF or Word document to a contract on creation or via the contract detail page, stored in Supabase Storage with the public URL saved as `fileUrl`.

**Architecture:** A pure `uploadContractFile` helper handles the Supabase Storage interaction; a new `attachContractFile` Server Action handles upload on the detail page; `createContract` is extended to optionally upload a file after creating the contract; both UI surfaces (new form + detail Document tab) wire to these actions.

**Tech Stack:** Supabase Storage (public bucket `contract-files`), `@supabase/supabase-js` admin client, Next.js Server Actions, `useActionState` + `router.refresh()` for detail page upload.

---

## File Map

| Path | Status | Responsibility |
|------|--------|---------------|
| `lib/storage/contract-files.ts` | Create | `uploadContractFile(workspaceId, contractId, file): Promise<string>` |
| `lib/storage/__tests__/contract-files.test.ts` | Create | 4 unit tests (mocked Supabase Storage) |
| `lib/contracts/file-actions.ts` | Create | `attachContractFile` Server Action for detail page upload |
| `lib/contracts/__tests__/file-actions.test.ts` | Create | 6 unit tests |
| `lib/contracts/actions.ts` | Modify | Add optional file upload after contract creation |
| `app/(dashboard)/contracts/new/page.tsx` | Modify | Add file input + `encType="multipart/form-data"` |
| `components/contract-detail.tsx` | Modify | Add upload form in Document tab, `router.refresh()` on success |

---

## Pre-requisite: Create Supabase Storage bucket (manual step)

Before running any code, create the storage bucket in the Supabase dashboard:

1. Go to your Supabase project → **Storage**
2. Click **New bucket**
3. Name: `contract-files`
4. Toggle **Public bucket** ON
5. Click **Save**

This bucket is public — file URLs are permanent and don't expire, which keeps `fileUrl` in the DB simple. File paths are scoped by `workspaceId/contractId` so they aren't guessable collisions.

---

## Task 1: Storage upload helper (TDD)

**Files:**
- Create: `lib/storage/contract-files.ts`
- Create: `lib/storage/__tests__/contract-files.test.ts`

- [ ] **Step 1: Write failing tests**

Create `lib/storage/__tests__/contract-files.test.ts`:

```ts
jest.mock('@supabase/supabase-js', () => {
  const mockUpload = jest.fn()
  const mockGetPublicUrl = jest.fn()
  return {
    createClient: jest.fn(() => ({
      storage: {
        from: jest.fn(() => ({
          upload: mockUpload,
          getPublicUrl: mockGetPublicUrl,
        })),
      },
    })),
    __mockUpload: () => mockUpload,
    __mockGetPublicUrl: () => mockGetPublicUrl,
  }
})

import { uploadContractFile } from '../contract-files'

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key'

function makeFile(name = 'contract.pdf', sizeBytes = 1024): File {
  return new File([new Uint8Array(sizeBytes)], name, { type: 'application/pdf' })
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('uploadContractFile', () => {
  it('returns public URL on successful upload', async () => {
    const { __mockUpload, __mockGetPublicUrl } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: null })
    __mockGetPublicUrl().mockReturnValue({
      data: { publicUrl: 'https://test.supabase.co/storage/v1/object/public/contract-files/ws-1/ct-1/contract.pdf' },
    })

    const url = await uploadContractFile('ws-1', 'ct-1', makeFile())
    expect(url).toBe('https://test.supabase.co/storage/v1/object/public/contract-files/ws-1/ct-1/contract.pdf')
  })

  it('throws when Supabase storage returns an error', async () => {
    const { __mockUpload } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: { message: 'bucket not found' } })

    await expect(uploadContractFile('ws-1', 'ct-1', makeFile())).rejects.toThrow('Storage upload failed: bucket not found')
  })

  it('uploads with upsert: true so replacing a file works', async () => {
    const { __mockUpload, __mockGetPublicUrl } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: null })
    __mockGetPublicUrl().mockReturnValue({ data: { publicUrl: 'https://example.com/file' } })

    await uploadContractFile('ws-1', 'ct-1', makeFile())
    expect(__mockUpload()).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(File),
      expect.objectContaining({ upsert: true })
    )
  })

  it('constructs storage path as workspaceId/contractId/contract.{ext}', async () => {
    const { __mockUpload, __mockGetPublicUrl } = jest.requireMock('@supabase/supabase-js')
    __mockUpload().mockResolvedValue({ error: null })
    __mockGetPublicUrl().mockReturnValue({ data: { publicUrl: 'https://example.com/file' } })

    await uploadContractFile('ws-1', 'ct-1', makeFile('my-contract.docx'))
    expect(__mockUpload()).toHaveBeenCalledWith(
      'ws-1/ct-1/contract.docx',
      expect.any(File),
      expect.any(Object)
    )
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx jest lib/storage/__tests__/contract-files.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../contract-files'`

- [ ] **Step 3: Implement the helper**

Create `lib/storage/contract-files.ts`:

```ts
import { createClient } from '@supabase/supabase-js'

const BUCKET = 'contract-files'

function getStorageClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function uploadContractFile(
  workspaceId: string,
  contractId: string,
  file: File
): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'bin'
  const path = `${workspaceId}/${contractId}/contract.${ext}`

  const supabase = getStorageClient()
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type })

  if (error) throw new Error(`Storage upload failed: ${error.message}`)

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx jest lib/storage/__tests__/contract-files.test.ts --no-coverage
```

Expected: 4 tests passing.

- [ ] **Step 5: Run full suite**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 6: Commit**

```bash
git add lib/storage/contract-files.ts lib/storage/__tests__/contract-files.test.ts
git commit -m "feat: add uploadContractFile Supabase Storage helper"
```

---

## Task 2: `attachContractFile` Server Action (TDD)

**Files:**
- Create: `lib/contracts/__tests__/file-actions.test.ts`
- Create: `lib/contracts/file-actions.ts`

- [ ] **Step 1: Write failing tests**

Create `lib/contracts/__tests__/file-actions.test.ts`:

```ts
import { attachContractFile } from '../file-actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { uploadContractFile } from '@/lib/storage/contract-files'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    workspace: { create: jest.fn() },
    contract: { findFirst: jest.fn(), update: jest.fn() },
  },
}))
jest.mock('@/lib/storage/contract-files')

const mockAuth = { getUser: jest.fn() }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
})

const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'member', createdAt: new Date() }
const mockContract = { id: 'ct-1', workspaceId: 'ws-1' }

function makeFormData(fileSize = 1024, contractId = 'ct-1'): FormData {
  const fd = new FormData()
  fd.set('contract_id', contractId)
  fd.set('contract_file', new File([new Uint8Array(fileSize)], 'contract.pdf', { type: 'application/pdf' }))
  return fd
}

describe('attachContractFile', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await attachContractFile(null, makeFormData())
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('returns error when no file provided', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    const fd = new FormData()
    fd.set('contract_id', 'ct-1')
    fd.set('contract_file', new File([], 'empty.pdf', { type: 'application/pdf' }))
    const result = await attachContractFile(null, fd)
    expect(result).toEqual({ error: 'No file selected.' })
  })

  it('returns error when file exceeds 10MB', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    const result = await attachContractFile(null, makeFormData(11 * 1024 * 1024))
    expect(result).toEqual({ error: 'File must be under 10MB.' })
  })

  it('returns error when contract not found', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(null)
    const result = await attachContractFile(null, makeFormData())
    expect(result).toEqual({ error: 'Contract not found.' })
  })

  it('updates contract fileUrl and returns null on success', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    jest.mocked(uploadContractFile).mockResolvedValue('https://example.com/file.pdf')
    jest.mocked(prisma.contract.update).mockResolvedValue({} as never)

    const result = await attachContractFile(null, makeFormData())
    expect(result).toBeNull()
    expect(uploadContractFile).toHaveBeenCalledWith('ws-1', 'ct-1', expect.any(File))
    expect(prisma.contract.update).toHaveBeenCalledWith({
      where: { id: 'ct-1' },
      data: { fileUrl: 'https://example.com/file.pdf' },
    })
  })

  it('returns error when upload throws', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember)
    jest.mocked(prisma.contract.findFirst).mockResolvedValue(mockContract as never)
    jest.mocked(uploadContractFile).mockRejectedValue(new Error('bucket not found'))

    const result = await attachContractFile(null, makeFormData())
    expect(result).toEqual({ error: 'Failed to upload file. Please try again.' })
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx jest lib/contracts/__tests__/file-actions.test.ts --no-coverage
```

Expected: FAIL — `Cannot find module '../file-actions'`

- [ ] **Step 3: Implement the Server Action**

Create `lib/contracts/file-actions.ts`:

```ts
'use server'

import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { uploadContractFile } from '@/lib/storage/contract-files'

type ActionState = { error: string } | null

export async function attachContractFile(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const contractId = formData.get('contract_id') as string
  const file = formData.get('contract_file') as File | null

  if (!file || file.size === 0) return { error: 'No file selected.' }
  if (file.size > 10 * 1024 * 1024) return { error: 'File must be under 10MB.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Workspace not found.' }

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
  })
  if (!contract) return { error: 'Contract not found.' }

  try {
    const fileUrl = await uploadContractFile(member.workspaceId, contractId, file)
    await prisma.contract.update({ where: { id: contractId }, data: { fileUrl } })
  } catch (e) {
    console.error('[attachContractFile]', e)
    return { error: 'Failed to upload file. Please try again.' }
  }

  return null
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx jest lib/contracts/__tests__/file-actions.test.ts --no-coverage
```

Expected: 6 tests passing.

- [ ] **Step 5: Run full suite**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 6: Commit**

```bash
git add lib/contracts/file-actions.ts lib/contracts/__tests__/file-actions.test.ts
git commit -m "feat: add attachContractFile Server Action"
```

---

## Task 3: File upload on contract creation

**Files:**
- Modify: `lib/contracts/actions.ts`
- Modify: `app/(dashboard)/contracts/new/page.tsx`

- [ ] **Step 1: Add optional file upload to `createContract`**

Open `lib/contracts/actions.ts`. Import `uploadContractFile` at the top:

```ts
import { uploadContractFile } from '@/lib/storage/contract-files'
```

Inside the `try` block in `createContract`, after `contractId = contract.id` and before the closing `}`, add:

```ts
    const file = formData.get('contract_file') as File | null
    if (file && file.size > 0 && file.size <= 10 * 1024 * 1024) {
      try {
        const fileUrl = await uploadContractFile(member.workspaceId, contractId, file)
        await prisma.contract.update({ where: { id: contractId }, data: { fileUrl } })
      } catch (e) {
        console.error('[createContract] file upload failed, contract created without file:', e)
      }
    }
```

The entire modified `try` block in `createContract` should look like:

```ts
  let contractId: string
  try {
    const counterparty = await prisma.counterparty.create({
      data: {
        workspaceId: member.workspaceId,
        name: counterpartyName,
        role: counterpartyRole,
        contactInfo: counterpartyContact || null,
      },
    })

    const contract = await prisma.contract.create({
      data: {
        workspaceId: member.workspaceId,
        title,
        category,
        counterpartyId: counterparty.id,
        renewalType,
        effectiveDate: new Date(effectiveDateStr),
        endDate: endDateStr ? new Date(endDateStr) : null,
        termLengthMonths: termLengthStr ? parseInt(termLengthStr, 10) : null,
        noticePeriodDays: noticePeriodStr ? parseInt(noticePeriodStr, 10) : 30,
        contractValueKobo: contractValueStr
          ? Math.round(parseFloat(contractValueStr) * 100)
          : null,
        ownerId: member.id,
        statusEvents: {
          create: {
            toStatus: 'DRAFT',
            triggeredBy: 'user',
            triggeredByUserId: user.id,
          },
        },
      },
    })
    contractId = contract.id

    const file = formData.get('contract_file') as File | null
    if (file && file.size > 0 && file.size <= 10 * 1024 * 1024) {
      try {
        const fileUrl = await uploadContractFile(member.workspaceId, contractId, file)
        await prisma.contract.update({ where: { id: contractId }, data: { fileUrl } })
      } catch (e) {
        console.error('[createContract] file upload failed, contract created without file:', e)
      }
    }
  } catch (e) {
    console.error('[createContract]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }
```

- [ ] **Step 2: Run full test suite to confirm nothing breaks**

```bash
npm test -- --no-coverage
```

Expected: all tests passing (the `uploadContractFile` import is only called at runtime, not in tests, so no mock changes needed).

- [ ] **Step 3: Add file input to `/contracts/new`**

Open `app/(dashboard)/contracts/new/page.tsx`. Make two changes:

**Change 1:** Add `encType="multipart/form-data"` to the `<form>` tag:

```tsx
<form action={formAction} encType="multipart/form-data" className="space-y-8">
```

**Change 2:** Add a new `<section>` for the document upload between the Counterparty section and the submit buttons:

```tsx
        {/* Document */}
        <section className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">
            Document (Optional)
          </h2>
          <div>
            <label htmlFor="contract_file" className={labelCls}>
              Attach contract document
            </label>
            <input
              id="contract_file"
              name="contract_file"
              type="file"
              accept=".pdf,.doc,.docx"
              className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            <p className="mt-1 text-xs text-gray-400">PDF, DOC, or DOCX — max 10 MB</p>
          </div>
        </section>
```

- [ ] **Step 4: Run build to confirm no TypeScript errors**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 5: Commit**

```bash
git add lib/contracts/actions.ts app/(dashboard)/contracts/new/page.tsx
git commit -m "feat: add optional file upload to contract creation form"
```

---

## Task 4: Upload form on contract detail Document tab

**Files:**
- Modify: `components/contract-detail.tsx`

- [ ] **Step 1: Add imports**

Open `components/contract-detail.tsx`. Add to the existing imports:

```tsx
import { useActionState, useEffect, useRef } from 'react'
import { Upload } from 'lucide-react'
import { attachContractFile } from '@/lib/contracts/file-actions'
```

Note: `useState` is already imported — change the `useState` import line to include the new hooks. The existing line is:
```tsx
import { useState } from 'react';
```
Replace it with:
```tsx
import { useState, useActionState, useEffect, useRef } from 'react';
```

And add `Upload` to the existing lucide-react import line (which already has `Download`):
```tsx
import {
  ArrowLeft, Download, Upload, RefreshCw, Calendar, User,
  Clock, DollarSign, FileText, ArrowRight, ChevronRight
} from 'lucide-react';
```

- [ ] **Step 2: Add upload state inside the component**

Inside `ContractDetail`, after the existing `const [activeTab, setActiveTab] = useState<TabId>('overview')` line, add:

```tsx
  const [uploadState, uploadAction, uploadPending] = useActionState(attachContractFile, null)
  const hasUploaded = useRef(false)

  useEffect(() => {
    if (!hasUploaded.current) { hasUploaded.current = true; return }
    if (uploadState === null) router.refresh()
  }, [uploadState])
```

- [ ] **Step 3: Replace the Document tab content**

Find the `{activeTab === 'document' && (` block (currently lines 204–225). Replace it entirely with:

```tsx
          {activeTab === 'document' && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col items-center justify-center gap-4 min-h-64">
              <div className="w-16 h-16 rounded-xl bg-indigo-50 flex items-center justify-center">
                <FileText className="w-8 h-8 text-indigo-400" />
              </div>
              <p className="text-gray-700" style={{ fontSize: '14px', fontWeight: 600 }}>Contract Document</p>

              {contract.fileUrl && (
                <a
                  href={contract.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
                  style={{ fontSize: '13px' }}
                >
                  <Download className="w-4 h-4" />
                  Download
                </a>
              )}

              <form action={uploadAction} encType="multipart/form-data" className="flex flex-col items-center gap-2">
                <input type="hidden" name="contract_id" value={contract.id} />
                <label
                  htmlFor="detail-file-input"
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border border-dashed border-gray-300 text-gray-500 hover:border-blue-400 hover:text-blue-600 cursor-pointer transition-colors"
                  style={{ fontSize: '13px' }}
                >
                  <Upload className="w-4 h-4" />
                  {contract.fileUrl ? 'Replace document' : 'Upload document'}
                </label>
                <input
                  id="detail-file-input"
                  name="contract_file"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="sr-only"
                  onChange={(e) => e.target.form?.requestSubmit()}
                />
                {uploadPending && (
                  <p className="text-blue-500" style={{ fontSize: '12px' }}>Uploading…</p>
                )}
                {uploadState?.error && (
                  <p className="text-red-500" style={{ fontSize: '12px' }}>{uploadState.error}</p>
                )}
              </form>

              {!contract.fileUrl && !uploadPending && (
                <p className="text-gray-400" style={{ fontSize: '13px' }}>PDF, DOC, or DOCX — max 10 MB</p>
              )}
            </div>
          )}
```

- [ ] **Step 4: Run build to confirm no TypeScript errors**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 5: Run full test suite**

```bash
npm test -- --no-coverage
```

Expected: all tests passing.

- [ ] **Step 6: Commit**

```bash
git add components/contract-detail.tsx
git commit -m "feat: add file upload form to contract detail Document tab"
```

---

## Manual Verification

1. Make sure the `contract-files` bucket exists in Supabase Storage (the manual step above).
2. `npm run dev`
3. Create a new contract with a PDF file attached — confirm the file appears on the detail page with a Download link.
4. Open an existing contract (no file) → go to Document tab → upload a PDF → page should refresh and show Download link.
5. Click Download — the PDF should open in a new tab.
6. Upload again on the same contract — confirm the file is replaced (upsert).

---

## Self-Review Checklist

- [x] **Spec coverage:** ROADMAP Milestone 6 requires: file upload on `/contracts/new` ✓, file upload on contract detail ✓, stored in Supabase Storage ✓, linked via `file_url` ✓, no AI extraction ✓
- [x] **No placeholders:** all code blocks complete
- [x] **Type consistency:** `uploadContractFile(workspaceId, contractId, file: File): Promise<string>` used consistently in `contract-files.ts`, `file-actions.ts`, and `actions.ts`
- [x] **Size validation:** 10MB limit enforced in both `attachContractFile` (returns error) and `createContract` (silently skips if over limit — acceptable since creation succeeds regardless)
- [x] **Security:** service role key only used server-side; file path scoped by workspaceId; no user-controlled path components beyond extension
