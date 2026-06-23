# Team & Permissions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement role-based access control (RBAC) for Contractly — four roles (ADMIN/MANAGER/MEMBER/VIEWER), category-scoped visibility for Managers/Viewers, contract-level participant grants, and a redesigned team settings page.

**Architecture:** Application-layer enforcement via pure permission functions in `lib/permissions/`; all queries routed through `getContractListForMember`; every mutating Server Action calls `assertCanEdit` before proceeding. RLS remains workspace-scoped only (WITH CHECK fix is a separate follow-on milestone per design spec).

**Tech Stack:** Next.js App Router, Prisma 6, PostgreSQL (Supabase), TypeScript strict, Jest 30, `useActionState` for forms.

**Spec:** `docs/superpowers/specs/2026-06-23-team-permissions-design.md`

---

## File Map

**New files:**
- `prisma/migrations/20260623000000_team_permissions/migration.sql`
- `lib/permissions/index.ts` — 4 pure permission functions
- `lib/permissions/__tests__/permissions.test.ts`
- `lib/team/actions.ts` — Server Actions: inviteMember, updateMemberRole, addParticipant, removeParticipant
- `lib/team/__tests__/actions.test.ts`
- `components/team-invite-form.tsx` — client invite form
- `components/participants-panel.tsx` — contract detail sidebar panel

**Modified files:**
- `prisma/schema.prisma` — new enums + models
- `lib/auth/actions.ts:53` — `role: 'member'` → `role: 'MEMBER'`
- `lib/auth/actions.test.ts:72` — update mock
- `lib/contracts/actions.ts:29` — `role: 'member'` → `role: 'MEMBER'`
- `lib/contracts/actions.test.ts:53,98` — update mocks
- `lib/lifecycle/actions.ts:27` — `role: 'member'` → `role: 'MEMBER'`; add `assertCanEdit`
- `lib/lifecycle/__tests__/actions.test.ts:29,49` — update mocks; mock `assertCanEdit`
- `lib/contracts/__tests__/file-actions.test.ts:24` — update mock; mock `assertCanEdit`
- `lib/esign/__tests__/signature-actions.test.ts` — mock `assertCanEdit`
- `app/(dashboard)/layout.tsx:26` — `role: 'member'` → `role: 'MEMBER'`
- `lib/contracts/list-query.ts` — replace `getContractList` with `getContractListForMember`
- `lib/contracts/__tests__/list-query.test.ts` — update tests
- `lib/contracts/queries.ts` — add `ownerId`+`participants` to `ContractDetailData`; add `assertCanEdit`
- `lib/contracts/file-actions.ts` — add `assertCanEdit` call
- `lib/workspace/invitations.ts` — add `role`+`categoryScope` to create/accept
- `lib/workspace/invite-actions.ts` — pass role+categoryScope through
- `lib/workspace/__tests__/invitations.test.ts` — update tests
- `app/(dashboard)/settings/team/page.tsx` — redesign with roles, categories, invite form
- `app/(dashboard)/contracts/[id]/page.tsx` — permission check + ParticipantsPanel
- `app/(dashboard)/contracts/page.tsx` — switch to `getContractListForMember`

---

## Task 1: Schema + Migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260623000000_team_permissions/migration.sql`

- [ ] **Step 1: Update `prisma/schema.prisma`**

Replace the `WorkspaceMember` model and add new enums/models. The full diff:

```prisma
// Add after existing enums (after ReminderType):

enum MemberRole {
  ADMIN
  MANAGER
  MEMBER
  VIEWER
}

enum ContractAccessLevel {
  ASSIGNEE
  VIEWER
}
```

Replace the `WorkspaceMember` model with:
```prisma
model WorkspaceMember {
  id              String            @id @default(cuid())
  workspaceId     String            @map("workspace_id")
  userId          String            @map("user_id")
  role            MemberRole        @default(MEMBER)
  categoryScope   ContractCategory? @map("category_scope")
  canApproveLegal Boolean           @default(false) @map("can_approve_legal")
  createdAt       DateTime          @default(now()) @map("created_at")

  workspace           Workspace             @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  ownedContracts      Contract[]
  legalReviewQueue    Contract[]            @relation("LegalApprover")
  overrideRequests    LegalOverrideRequest[] @relation("OverrideRequester")
  overrideReviews     LegalOverrideRequest[] @relation("OverrideReviewer")
  reviewTokensCreated ContractReviewToken[] @relation("ReviewTokensCreated")
  invitationsSent     WorkspaceInvitation[] @relation("InvitationsSent")
  participantIn       ContractParticipant[] @relation("ParticipantMember")
  participantsAdded   ContractParticipant[] @relation("ParticipantAddedBy")

  @@unique([workspaceId, userId])
  @@index([userId])
  @@map("workspace_members")
}
```

Add `ContractParticipant` model (after `Reminder`):
```prisma
model ContractParticipant {
  id          String              @id @default(cuid())
  contractId  String              @map("contract_id")
  memberId    String              @map("member_id")
  accessLevel ContractAccessLevel @map("access_level")
  addedById   String              @map("added_by_id")
  createdAt   DateTime            @default(now()) @map("created_at")

  contract Contract        @relation(fields: [contractId], references: [id], onDelete: Cascade)
  member   WorkspaceMember @relation("ParticipantMember", fields: [memberId], references: [id], onDelete: Cascade)
  addedBy  WorkspaceMember @relation("ParticipantAddedBy", fields: [addedById], references: [id])

  @@unique([contractId, memberId])
  @@index([contractId])
  @@index([memberId])
  @@map("contract_participants")
}
```

In `Contract` model, add relation (alongside `reviewTokens`):
```prisma
  participants ContractParticipant[]
```

Replace `WorkspaceInvitation` model with:
```prisma
model WorkspaceInvitation {
  id              String            @id @default(cuid())
  workspaceId     String            @map("workspace_id")
  email           String
  role            MemberRole        @default(MEMBER)
  categoryScope   ContractCategory? @map("category_scope")
  canApproveLegal Boolean           @default(true) @map("can_approve_legal")
  token           String            @unique @default(cuid())
  invitedById     String            @map("invited_by_id")
  acceptedAt      DateTime?         @map("accepted_at")
  expiresAt       DateTime          @map("expires_at")
  createdAt       DateTime          @default(now()) @map("created_at")

  workspace Workspace       @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  invitedBy WorkspaceMember @relation("InvitationsSent", fields: [invitedById], references: [id])

  @@unique([workspaceId, email])
  @@map("workspace_invitations")
}
```

- [ ] **Step 2: Create migration directory and SQL file**

Create `prisma/migrations/20260623000000_team_permissions/migration.sql`:

```sql
-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('ADMIN', 'MANAGER', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "ContractAccessLevel" AS ENUM ('ASSIGNEE', 'VIEWER');

-- AlterTable workspace_members: migrate role TEXT → MemberRole enum
ALTER TABLE "workspace_members" ADD COLUMN "role_new" "MemberRole" NOT NULL DEFAULT 'MEMBER';
UPDATE "workspace_members" SET "role_new" =
  CASE WHEN "role" = 'admin' THEN 'ADMIN'::"MemberRole" ELSE 'MEMBER'::"MemberRole" END;
ALTER TABLE "workspace_members" DROP COLUMN "role";
ALTER TABLE "workspace_members" RENAME COLUMN "role_new" TO "role";

-- AlterTable workspace_members: add categoryScope
ALTER TABLE "workspace_members" ADD COLUMN "category_scope" "ContractCategory";

-- AlterTable workspace_invitations: add role + categoryScope
ALTER TABLE "workspace_invitations" ADD COLUMN "role" "MemberRole" NOT NULL DEFAULT 'MEMBER';
ALTER TABLE "workspace_invitations" ADD COLUMN "category_scope" "ContractCategory";

-- CreateTable contract_participants
CREATE TABLE "contract_participants" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "access_level" "ContractAccessLevel" NOT NULL,
    "added_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_participants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contract_participants_contract_id_member_id_key"
  ON "contract_participants"("contract_id", "member_id");

-- CreateIndex
CREATE INDEX "contract_participants_contract_id_idx" ON "contract_participants"("contract_id");

-- CreateIndex
CREATE INDEX "contract_participants_member_id_idx" ON "contract_participants"("member_id");

-- AddForeignKey
ALTER TABLE "contract_participants" ADD CONSTRAINT "contract_participants_contract_id_fkey"
  FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_participants" ADD CONSTRAINT "contract_participants_member_id_fkey"
  FOREIGN KEY ("member_id") REFERENCES "workspace_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_participants" ADD CONSTRAINT "contract_participants_added_by_id_fkey"
  FOREIGN KEY ("added_by_id") REFERENCES "workspace_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
```

- [ ] **Step 3: Apply the migration**

```bash
npx prisma db execute --file prisma/migrations/20260623000000_team_permissions/migration.sql --schema prisma/schema.prisma
npx prisma migrate resolve --applied 20260623000000_team_permissions
npx prisma generate
```

- [ ] **Step 4: Confirm build compiles**

```bash
npm run build
```

Expected: build succeeds (TypeScript will surface any type errors from the `role` enum change — those are fixed in Task 2).

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20260623000000_team_permissions/
git commit -m "feat: add MemberRole/ContractAccessLevel enums + ContractParticipant table"
```

---

## Task 2: Fix Hardcoded `role: 'member'` Strings

**Files:**
- Modify: `lib/auth/actions.ts`
- Modify: `lib/auth/actions.test.ts`
- Modify: `lib/contracts/actions.ts`
- Modify: `lib/contracts/actions.test.ts`
- Modify: `lib/lifecycle/actions.ts`
- Modify: `lib/lifecycle/__tests__/actions.test.ts`
- Modify: `lib/contracts/__tests__/file-actions.test.ts`
- Modify: `app/(dashboard)/layout.tsx`

- [ ] **Step 1: Update `lib/auth/actions.ts:53`**

```typescript
// Before:
members: { create: { userId: data.user.id, role: 'member' } },
// After:
members: { create: { userId: data.user.id, role: 'MEMBER' } },
```

- [ ] **Step 2: Update `lib/auth/actions.test.ts:72`**

```typescript
// Before:
create: { userId: 'uid-1', role: 'member' },
// After:
create: { userId: 'uid-1', role: 'MEMBER' },
```

- [ ] **Step 3: Update `lib/contracts/actions.ts:29`**

```typescript
// Before:
members: { create: { userId: user.id, role: 'member' } },
// After:
members: { create: { userId: user.id, role: 'MEMBER' } },
```

- [ ] **Step 4: Update `lib/contracts/actions.test.ts:53` and `:98`**

```typescript
// Line 53 — mock member object:
const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'MEMBER' as const, categoryScope: null, canApproveLegal: false, createdAt: new Date() }

// Line 98 — workspace create expectation:
data: expect.objectContaining({ members: { create: { userId: 'uid-1', role: 'MEMBER' } } }),
```

- [ ] **Step 5: Update `lib/lifecycle/actions.ts:27`**

```typescript
// Before:
members: { create: { userId: user.id, role: 'member' } },
// After:
members: { create: { userId: user.id, role: 'MEMBER' } },
```

- [ ] **Step 6: Update `lib/lifecycle/__tests__/actions.test.ts:29` and `:49`**

```typescript
// Line 29 — mock member:
const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'MEMBER' as const, categoryScope: null, canApproveLegal: false, createdAt: new Date() }

// Line 49 — workspace create expectation:
data: expect.objectContaining({ members: { create: { userId: 'uid-1', role: 'MEMBER' } } }),
```

- [ ] **Step 7: Update `lib/contracts/__tests__/file-actions.test.ts:24`**

```typescript
// Before:
const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'member', createdAt: new Date() }
// After:
const mockMember = { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1', role: 'MEMBER' as const, categoryScope: null, canApproveLegal: false, createdAt: new Date() }
```

- [ ] **Step 8: Update `app/(dashboard)/layout.tsx:26`**

```typescript
// Before:
members: { create: { userId: user.id, role: 'member' } },
// After:
members: { create: { userId: user.id, role: 'MEMBER' } },
```

- [ ] **Step 9: Run tests to confirm no regressions**

```bash
npm run test
```

Expected: all existing tests pass.

- [ ] **Step 10: Commit**

```bash
git add lib/auth/actions.ts lib/auth/actions.test.ts lib/contracts/actions.ts lib/contracts/actions.test.ts \
  lib/lifecycle/actions.ts lib/lifecycle/__tests__/actions.test.ts \
  lib/contracts/__tests__/file-actions.test.ts app/(dashboard)/layout.tsx
git commit -m "fix: migrate hardcoded role 'member' string to MemberRole enum 'MEMBER'"
```

---

## Task 3: Permission Pure Functions (TDD)

**Files:**
- Create: `lib/permissions/__tests__/permissions.test.ts`
- Create: `lib/permissions/index.ts`

- [ ] **Step 1: Write the failing tests**

Create `lib/permissions/__tests__/permissions.test.ts`:

```typescript
import {
  canViewContract,
  canEditContract,
  canAddParticipant,
  canManageMember,
} from '../index'
import type { PermissionMember, PermissionContract, PermissionParticipant } from '../index'

const admin: PermissionMember = { id: 'm-admin', role: 'ADMIN', categoryScope: null }
const hrManager: PermissionMember = { id: 'm-hr', role: 'MANAGER', categoryScope: 'EMPLOYMENT' }
const finManager: PermissionMember = { id: 'm-fin', role: 'MANAGER', categoryScope: 'LOAN_FINANCING' }
const member: PermissionMember = { id: 'm-mbr', role: 'MEMBER', categoryScope: null }
const viewer: PermissionMember = { id: 'm-vwr', role: 'VIEWER', categoryScope: 'EMPLOYMENT' }

const hrContract: PermissionContract = { ownerId: 'm-hr', category: 'EMPLOYMENT' }
const finContract: PermissionContract = { ownerId: 'm-fin', category: 'LOAN_FINANCING' }
const memberContract: PermissionContract = { ownerId: 'm-mbr', category: 'NDA' }

const asAssignee = (memberId: string): PermissionParticipant => ({ memberId, accessLevel: 'ASSIGNEE' })
const asViewer = (memberId: string): PermissionParticipant => ({ memberId, accessLevel: 'VIEWER' })

describe('canViewContract', () => {
  it('ADMIN can always view', () => {
    expect(canViewContract(admin, finContract, [])).toBe(true)
  })
  it('MANAGER can view own-category contract', () => {
    expect(canViewContract(hrManager, hrContract, [])).toBe(true)
  })
  it('MANAGER cannot view different-category contract they do not own or participate in', () => {
    expect(canViewContract(hrManager, finContract, [])).toBe(false)
  })
  it('MANAGER can view contract they own in a different category', () => {
    const ownedFin: PermissionContract = { ownerId: 'm-hr', category: 'LOAN_FINANCING' }
    expect(canViewContract(hrManager, ownedFin, [])).toBe(true)
  })
  it('MANAGER can view contract they are a participant on', () => {
    expect(canViewContract(hrManager, finContract, [asViewer('m-hr')])).toBe(true)
  })
  it('MEMBER can view own contract', () => {
    expect(canViewContract(member, memberContract, [])).toBe(true)
  })
  it('MEMBER cannot view unrelated contract', () => {
    expect(canViewContract(member, hrContract, [])).toBe(false)
  })
  it('MEMBER can view contract they are an ASSIGNEE on', () => {
    expect(canViewContract(member, hrContract, [asAssignee('m-mbr')])).toBe(true)
  })
  it('MEMBER can view contract they are a VIEWER participant on', () => {
    expect(canViewContract(member, hrContract, [asViewer('m-mbr')])).toBe(true)
  })
  it('VIEWER can view own-category contract', () => {
    expect(canViewContract(viewer, hrContract, [])).toBe(true)
  })
  it('VIEWER cannot view different-category contract without explicit participation', () => {
    expect(canViewContract(viewer, finContract, [])).toBe(false)
  })
  it('VIEWER can view contract they are explicitly added to', () => {
    expect(canViewContract(viewer, finContract, [asViewer('m-vwr')])).toBe(true)
  })
})

describe('canEditContract', () => {
  it('ADMIN can always edit', () => {
    expect(canEditContract(admin, finContract, [])).toBe(true)
  })
  it('VIEWER can never edit', () => {
    expect(canEditContract(viewer, hrContract, [])).toBe(false)
  })
  it('VIEWER cannot edit even as ASSIGNEE participant', () => {
    expect(canEditContract(viewer, hrContract, [asAssignee('m-vwr')])).toBe(false)
  })
  it('MANAGER can edit own-category contract', () => {
    expect(canEditContract(hrManager, hrContract, [])).toBe(true)
  })
  it('MANAGER cannot edit different-category contract without ownership or ASSIGNEE', () => {
    expect(canEditContract(hrManager, finContract, [])).toBe(false)
  })
  it('MANAGER can edit contract they own in a different category', () => {
    const ownedFin: PermissionContract = { ownerId: 'm-hr', category: 'LOAN_FINANCING' }
    expect(canEditContract(hrManager, ownedFin, [])).toBe(true)
  })
  it('MANAGER with VIEWER-only participation cannot edit', () => {
    expect(canEditContract(hrManager, finContract, [asViewer('m-hr')])).toBe(false)
  })
  it('MANAGER with ASSIGNEE participation can edit', () => {
    expect(canEditContract(hrManager, finContract, [asAssignee('m-hr')])).toBe(true)
  })
  it('MEMBER can edit own contract', () => {
    expect(canEditContract(member, memberContract, [])).toBe(true)
  })
  it('MEMBER cannot edit unowned contract without ASSIGNEE', () => {
    expect(canEditContract(member, hrContract, [])).toBe(false)
  })
  it('MEMBER with ASSIGNEE participation can edit', () => {
    expect(canEditContract(member, hrContract, [asAssignee('m-mbr')])).toBe(true)
  })
  it('MEMBER with VIEWER-only participation cannot edit', () => {
    expect(canEditContract(member, hrContract, [asViewer('m-mbr')])).toBe(false)
  })
})

describe('canAddParticipant', () => {
  it('ADMIN can always add participants', () => {
    expect(canAddParticipant(admin, hrContract)).toBe(true)
  })
  it('MANAGER can add participants to own-category contract', () => {
    expect(canAddParticipant(hrManager, hrContract)).toBe(true)
  })
  it('MANAGER can add participants to contract they own in a different category', () => {
    const ownedFin: PermissionContract = { ownerId: 'm-hr', category: 'LOAN_FINANCING' }
    expect(canAddParticipant(hrManager, ownedFin)).toBe(true)
  })
  it('MANAGER cannot add participants to a contract outside their category they do not own', () => {
    expect(canAddParticipant(hrManager, finContract)).toBe(false)
  })
  it('MEMBER can add participants to contract they own', () => {
    expect(canAddParticipant(member, memberContract)).toBe(true)
  })
  it('MEMBER cannot add participants to contract they do not own', () => {
    expect(canAddParticipant(member, hrContract)).toBe(false)
  })
  it('VIEWER can never add participants', () => {
    expect(canAddParticipant(viewer, hrContract)).toBe(false)
  })
})

describe('canManageMember', () => {
  it('ADMIN can manage any role and category', () => {
    expect(canManageMember(admin, 'ADMIN', null)).toBe(true)
    expect(canManageMember(admin, 'MANAGER', 'EMPLOYMENT')).toBe(true)
    expect(canManageMember(admin, 'MEMBER', null)).toBe(true)
  })
  it('MANAGER can invite MEMBER to their own category', () => {
    expect(canManageMember(hrManager, 'MEMBER', 'EMPLOYMENT')).toBe(true)
  })
  it('MANAGER can invite VIEWER to their own category', () => {
    expect(canManageMember(hrManager, 'VIEWER', 'EMPLOYMENT')).toBe(true)
  })
  it('MANAGER cannot invite MEMBER to a different category', () => {
    expect(canManageMember(hrManager, 'MEMBER', 'LOAN_FINANCING')).toBe(false)
  })
  it('MANAGER cannot invite another MANAGER', () => {
    expect(canManageMember(hrManager, 'MANAGER', 'EMPLOYMENT')).toBe(false)
  })
  it('MANAGER cannot invite ADMIN', () => {
    expect(canManageMember(hrManager, 'ADMIN', null)).toBe(false)
  })
  it('MEMBER cannot manage team', () => {
    expect(canManageMember(member, 'MEMBER', null)).toBe(false)
  })
  it('VIEWER cannot manage team', () => {
    expect(canManageMember(viewer, 'MEMBER', 'EMPLOYMENT')).toBe(false)
  })
})
```

- [ ] **Step 2: Run tests — confirm they all fail**

```bash
npx jest lib/permissions --no-coverage
```

Expected: cannot find module `../index`.

- [ ] **Step 3: Implement `lib/permissions/index.ts`**

```typescript
import type { MemberRole, ContractCategory, ContractAccessLevel } from '@prisma/client'

export type PermissionMember = {
  id: string
  role: MemberRole
  categoryScope: ContractCategory | null
}

export type PermissionContract = {
  ownerId: string
  category: ContractCategory
}

export type PermissionParticipant = {
  memberId: string
  accessLevel: ContractAccessLevel
}

export function canViewContract(
  member: PermissionMember,
  contract: PermissionContract,
  participants: PermissionParticipant[]
): boolean {
  if (member.role === 'ADMIN') return true
  if (member.role === 'MANAGER') {
    return (
      contract.category === member.categoryScope ||
      contract.ownerId === member.id ||
      participants.some(p => p.memberId === member.id)
    )
  }
  if (member.role === 'MEMBER') {
    return (
      contract.ownerId === member.id ||
      participants.some(p => p.memberId === member.id)
    )
  }
  // VIEWER
  return (
    contract.category === member.categoryScope ||
    participants.some(p => p.memberId === member.id)
  )
}

export function canEditContract(
  member: PermissionMember,
  contract: PermissionContract,
  participants: PermissionParticipant[]
): boolean {
  if (member.role === 'ADMIN') return true
  if (member.role === 'VIEWER') return false
  if (member.role === 'MANAGER') {
    return (
      contract.category === member.categoryScope ||
      contract.ownerId === member.id ||
      participants.some(p => p.memberId === member.id && p.accessLevel === 'ASSIGNEE')
    )
  }
  // MEMBER
  return (
    contract.ownerId === member.id ||
    participants.some(p => p.memberId === member.id && p.accessLevel === 'ASSIGNEE')
  )
}

export function canAddParticipant(
  actor: PermissionMember,
  contract: PermissionContract
): boolean {
  if (actor.role === 'ADMIN') return true
  if (actor.role === 'VIEWER') return false
  if (actor.role === 'MANAGER') {
    return (
      contract.category === actor.categoryScope ||
      contract.ownerId === actor.id
    )
  }
  // MEMBER
  return contract.ownerId === actor.id
}

export function canManageMember(
  actor: PermissionMember,
  targetRole: MemberRole,
  targetCategoryScope: ContractCategory | null
): boolean {
  if (actor.role === 'ADMIN') return true
  if (actor.role === 'MANAGER') {
    return (
      (targetRole === 'MEMBER' || targetRole === 'VIEWER') &&
      targetCategoryScope === actor.categoryScope
    )
  }
  return false
}
```

- [ ] **Step 4: Run tests — confirm all pass**

```bash
npx jest lib/permissions --no-coverage
```

Expected: 28 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/permissions/
git commit -m "feat: add permission pure functions with full test coverage"
```

---

## Task 4: Update `getContractListForMember` (TDD)

**Files:**
- Modify: `lib/contracts/list-query.ts`
- Modify: `lib/contracts/__tests__/list-query.test.ts`

- [ ] **Step 1: Write new failing tests**

Replace the contents of `lib/contracts/__tests__/list-query.test.ts`:

```typescript
import { getContractListForMember } from '../list-query'
import { prisma } from '@/lib/db/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn() },
    contract: { findMany: jest.fn() },
  },
}))

beforeEach(() => jest.clearAllMocks())

const baseContract = {
  id: 'ct-1',
  title: 'Service Agreement',
  status: 'ACTIVE' as const,
  category: 'VENDOR_SUPPLIER' as const,
  contractValueKobo: 500_000,
  endDate: null,
  createdAt: new Date('2026-01-01'),
  counterparty: { name: 'Acme Corp' },
}

const adminMember = { id: 'wm-admin', role: 'ADMIN' as const, categoryScope: null }
const hrManager = { id: 'wm-hr', role: 'MANAGER' as const, categoryScope: 'EMPLOYMENT' as const }
const regularMember = { id: 'wm-mbr', role: 'MEMBER' as const, categoryScope: null }
const hrViewer = { id: 'wm-vwr', role: 'VIEWER' as const, categoryScope: 'EMPLOYMENT' as const }

describe('getContractListForMember', () => {
  it('returns empty array when member not found', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(null)
    const result = await getContractListForMember('wm-missing', 'ws-1')
    expect(result).toEqual([])
    expect(prisma.contract.findMany).not.toHaveBeenCalled()
  })

  it('ADMIN: queries with workspaceId only (no OR clause)', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-admin', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workspaceId: 'ws-1' } })
    )
  })

  it('MANAGER: queries with category OR ownerId OR participants', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-hr', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: 'ws-1',
          OR: [
            { category: 'EMPLOYMENT' },
            { ownerId: 'wm-hr' },
            { participants: { some: { memberId: 'wm-hr' } } },
          ],
        },
      })
    )
  })

  it('MEMBER: queries with ownerId OR participants only', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(regularMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-mbr', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: 'ws-1',
          OR: [
            { ownerId: 'wm-mbr' },
            { participants: { some: { memberId: 'wm-mbr' } } },
          ],
        },
      })
    )
  })

  it('VIEWER: queries with category OR participants', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrViewer as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([])
    await getContractListForMember('wm-vwr', 'ws-1')
    expect(prisma.contract.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          workspaceId: 'ws-1',
          OR: [
            { category: 'EMPLOYMENT' },
            { participants: { some: { memberId: 'wm-vwr' } } },
          ],
        },
      })
    )
  })

  it('maps contract fields to ContractListItem', async () => {
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue([baseContract] as never)
    const [item] = await getContractListForMember('wm-admin', 'ws-1')
    expect(item).toMatchObject({
      id: 'ct-1',
      title: 'Service Agreement',
      status: 'ACTIVE',
      category: 'VENDOR_SUPPLIER',
      counterpartyName: 'Acme Corp',
      contractValueKobo: 500_000,
      endDate: null,
    })
  })

  it('computes daysUntilExpiry for future endDate', async () => {
    const futureDate = new Date(Date.now() + 30 * 86_400_000)
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contract.findMany).mockResolvedValue(
      [{ ...baseContract, endDate: futureDate }] as never
    )
    const [item] = await getContractListForMember('wm-admin', 'ws-1')
    expect(item.daysUntilExpiry).toBeGreaterThan(28)
    expect(item.daysUntilExpiry).toBeLessThan(32)
  })
})
```

- [ ] **Step 2: Run tests — confirm they fail**

```bash
npx jest lib/contracts/__tests__/list-query --no-coverage
```

Expected: FAIL — `getContractListForMember` is not exported.

- [ ] **Step 3: Replace `lib/contracts/list-query.ts`**

```typescript
import { prisma } from '@/lib/db/client'
import type { ContractStatus, ContractCategory, Prisma } from '@prisma/client'

export type ContractListItem = {
  id: string
  title: string
  status: ContractStatus
  category: ContractCategory
  counterpartyName: string
  contractValueKobo: number | null
  endDate: string | null
  daysUntilExpiry: number | null
}

const MS_PER_DAY = 1000 * 60 * 60 * 24

export async function getContractListForMember(
  memberId: string,
  workspaceId: string
): Promise<ContractListItem[]> {
  const member = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
    select: { role: true, categoryScope: true },
  })
  if (!member) return []

  let where: Prisma.ContractWhereInput

  if (member.role === 'ADMIN') {
    where = { workspaceId }
  } else if (member.role === 'MANAGER' && member.categoryScope) {
    where = {
      workspaceId,
      OR: [
        { category: member.categoryScope },
        { ownerId: memberId },
        { participants: { some: { memberId } } },
      ],
    }
  } else if (member.role === 'VIEWER' && member.categoryScope) {
    where = {
      workspaceId,
      OR: [
        { category: member.categoryScope },
        { participants: { some: { memberId } } },
      ],
    }
  } else {
    // MEMBER, or MANAGER/VIEWER without categoryScope (degenerate case)
    where = {
      workspaceId,
      OR: [
        { ownerId: memberId },
        { participants: { some: { memberId } } },
      ],
    }
  }

  const contracts = await prisma.contract.findMany({
    where,
    include: { counterparty: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  })

  const today = new Date()

  return contracts.map(c => ({
    id: c.id,
    title: c.title,
    status: c.status,
    category: c.category,
    counterpartyName: c.counterparty?.name ?? '',
    contractValueKobo: c.contractValueKobo,
    endDate: c.endDate?.toISOString() ?? null,
    daysUntilExpiry: c.endDate
      ? Math.ceil((c.endDate.getTime() - today.getTime()) / MS_PER_DAY)
      : null,
  }))
}
```

- [ ] **Step 4: Run tests — confirm all pass**

```bash
npx jest lib/contracts/__tests__/list-query --no-coverage
```

Expected: 7 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/contracts/list-query.ts lib/contracts/__tests__/list-query.test.ts
git commit -m "feat: role-aware getContractListForMember replaces getContractList"
```

---

## Task 5: Update `getContractById` + Add `assertCanEdit`

**Files:**
- Modify: `lib/contracts/queries.ts`

- [ ] **Step 1: Replace `lib/contracts/queries.ts`**

```typescript
import { prisma } from '@/lib/db/client'
import { canEditContract } from '@/lib/permissions'
import type { ContractStatus, ContractCategory, RenewalType, CounterpartyRole, ContractAccessLevel } from '@prisma/client'

export type ContractParticipantData = {
  id: string
  memberId: string
  accessLevel: ContractAccessLevel
  addedById: string
}

export type ContractDetailData = {
  id: string
  title: string
  status: ContractStatus
  category: ContractCategory
  renewalType: RenewalType
  effectiveDate: string
  endDate: string | null
  termLengthMonths: number | null
  noticePeriodDays: number
  contractValueKobo: number | null
  fileUrl: string | null
  docusealSubmissionId: number | null
  signedFileUrl: string | null
  ownerId: string
  counterparty: {
    id: string
    name: string
    role: CounterpartyRole
    contactInfo: string | null
  }
  ownerUserId: string
  participants: ContractParticipantData[]
  statusEvents: Array<{
    id: string
    fromStatus: ContractStatus | null
    toStatus: ContractStatus
    triggeredBy: string
    triggeredByUserId: string | null
    note: string | null
    createdAt: string
  }>
}

export async function getContractById(
  contractId: string,
  workspaceId: string
): Promise<ContractDetailData | null> {
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId },
    include: {
      counterparty: true,
      owner: true,
      statusEvents: { orderBy: { createdAt: 'asc' } },
      participants: true,
    },
  })
  if (!contract) return null

  return {
    id: contract.id,
    title: contract.title,
    status: contract.status,
    category: contract.category,
    renewalType: contract.renewalType,
    effectiveDate: contract.effectiveDate.toISOString(),
    endDate: contract.endDate?.toISOString() ?? null,
    termLengthMonths: contract.termLengthMonths,
    noticePeriodDays: contract.noticePeriodDays,
    contractValueKobo: contract.contractValueKobo,
    fileUrl: contract.fileUrl,
    docusealSubmissionId: contract.docusealSubmissionId,
    signedFileUrl: contract.signedFileUrl,
    ownerId: contract.ownerId,
    counterparty: {
      id: contract.counterparty.id,
      name: contract.counterparty.name,
      role: contract.counterparty.role,
      contactInfo: contract.counterparty.contactInfo,
    },
    ownerUserId: contract.owner.userId,
    participants: contract.participants.map(p => ({
      id: p.id,
      memberId: p.memberId,
      accessLevel: p.accessLevel,
      addedById: p.addedById,
    })),
    statusEvents: contract.statusEvents.map(e => ({
      id: e.id,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      triggeredBy: e.triggeredBy,
      triggeredByUserId: e.triggeredByUserId,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    })),
  }
}

export async function assertCanEdit(userId: string, contractId: string): Promise<void> {
  const member = await prisma.workspaceMember.findFirst({
    where: { userId },
    select: { id: true, role: true, categoryScope: true, workspaceId: true },
  })
  if (!member) throw new Error('Forbidden.')

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
    select: { id: true, ownerId: true, category: true },
  })
  if (!contract) throw new Error('Not found.')

  const participants = await prisma.contractParticipant.findMany({
    where: { contractId },
    select: { memberId: true, accessLevel: true },
  })

  if (!canEditContract(member, contract, participants)) {
    throw new Error('Forbidden.')
  }
}
```

- [ ] **Step 2: Run build to confirm types**

```bash
npm run build
```

Expected: clean compile. Fix any type errors before proceeding.

- [ ] **Step 3: Commit**

```bash
git add lib/contracts/queries.ts
git commit -m "feat: add ownerId+participants to ContractDetailData and assertCanEdit helper"
```

---

## Task 6: Guard Mutating Server Actions with `assertCanEdit`

**Files:**
- Modify: `lib/lifecycle/actions.ts`
- Modify: `lib/lifecycle/__tests__/actions.test.ts`
- Modify: `lib/contracts/file-actions.ts`
- Modify: `lib/contracts/__tests__/file-actions.test.ts`
- Modify: `lib/esign/signature-actions.ts`
- Modify: `lib/esign/__tests__/signature-actions.test.ts`

- [ ] **Step 1: Guard `applyStatusTransition` in `lib/lifecycle/actions.ts`**

After the existing `if (!contract)` check (around line 34), add:

```typescript
import { assertCanEdit } from '@/lib/contracts/queries'

// Inside applyStatusTransition, after fetching user and member, before fetching contract:
try {
  await assertCanEdit(user.id, contractId)
} catch {
  return { error: 'You do not have permission to update this contract.' }
}
```

Place this call immediately after the `if (!member)` block (after the workspace fallback create block), before the `prisma.contract.findFirst` call.

- [ ] **Step 2: Update `lib/lifecycle/__tests__/actions.test.ts` to mock `assertCanEdit`**

Add at the top of the file (after existing `jest.mock` calls):

```typescript
jest.mock('@/lib/contracts/queries', () => ({
  assertCanEdit: jest.fn().mockResolvedValue(undefined),
}))
```

Add a test for the denied case:

```typescript
it('returns error when user cannot edit contract', async () => {
  const { assertCanEdit } = await import('@/lib/contracts/queries')
  jest.mocked(assertCanEdit).mockRejectedValueOnce(new Error('Forbidden.'))
  mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
  const result = await applyStatusTransition('ct-1', 'ACTIVE')
  expect(result).toEqual({ error: 'You do not have permission to update this contract.' })
})
```

- [ ] **Step 3: Guard `attachContractFile` in `lib/contracts/file-actions.ts`**

Add import at the top:

```typescript
import { assertCanEdit } from '@/lib/contracts/queries'
```

After `if (!member) return { error: 'Workspace not found.' }` and before the `prisma.contract.findFirst` call, add:

```typescript
  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to update this contract.' }
  }
```

- [ ] **Step 4: Update `lib/contracts/__tests__/file-actions.test.ts` to mock `assertCanEdit`**

Add after existing `jest.mock` calls:

```typescript
jest.mock('@/lib/contracts/queries', () => ({
  assertCanEdit: jest.fn().mockResolvedValue(undefined),
}))
```

Add test:

```typescript
it('returns error when user cannot edit contract', async () => {
  const { assertCanEdit } = await import('@/lib/contracts/queries')
  jest.mocked(assertCanEdit).mockRejectedValueOnce(new Error('Forbidden.'))
  mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(mockMember as never)
  const result = await attachContractFile(null, makeFormData())
  expect(result).toEqual({ error: 'You do not have permission to update this contract.' })
})
```

- [ ] **Step 5: Guard `sendForSignature` in `lib/esign/signature-actions.ts`**

Add import:

```typescript
import { assertCanEdit } from '@/lib/contracts/queries'
```

After `if (!member) return { error: 'Not authenticated.' }`, add:

```typescript
  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to update this contract.' }
  }
```

- [ ] **Step 6: Update `lib/esign/__tests__/signature-actions.test.ts` to mock `assertCanEdit`**

Add after existing `jest.mock` calls:

```typescript
jest.mock('@/lib/contracts/queries', () => ({
  assertCanEdit: jest.fn().mockResolvedValue(undefined),
}))
```

Add test:

```typescript
it('returns error when user cannot edit contract', async () => {
  const { assertCanEdit } = await import('@/lib/contracts/queries')
  jest.mocked(assertCanEdit).mockRejectedValueOnce(new Error('Forbidden.'))
  mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-1' } } })
  jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(
    { id: 'wm-1', workspaceId: 'ws-1', userId: 'uid-1' } as never
  )
  const result = await sendForSignature('ct-1', 'signer@example.com', 'Signer Name')
  expect(result).toEqual({ error: 'You do not have permission to update this contract.' })
})
```

- [ ] **Step 7: Run all tests**

```bash
npm run test
```

Expected: all tests pass. Fix any TypeScript or mock errors before proceeding.

- [ ] **Step 8: Commit**

```bash
git add lib/lifecycle/actions.ts lib/lifecycle/__tests__/actions.test.ts \
  lib/contracts/file-actions.ts lib/contracts/__tests__/file-actions.test.ts \
  lib/esign/signature-actions.ts lib/esign/__tests__/signature-actions.test.ts
git commit -m "feat: guard mutating Server Actions with assertCanEdit permission check"
```

---

## Task 7: Update Invitations + Team Management Actions (TDD)

**Files:**
- Modify: `lib/workspace/invitations.ts`
- Modify: `lib/workspace/invite-actions.ts`
- Modify: `lib/workspace/__tests__/invitations.test.ts`
- Create: `lib/team/actions.ts`
- Create: `lib/team/__tests__/actions.test.ts`

- [ ] **Step 1: Update `lib/workspace/invitations.ts`**

```typescript
import { prisma } from '@/lib/db/client'
import type { WorkspaceInvitation, MemberRole, ContractCategory } from '@prisma/client'

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000

export type InviteOptions = {
  role?: MemberRole
  categoryScope?: ContractCategory | null
  canApproveLegal?: boolean
}

export async function createInvitation(
  workspaceId: string,
  email: string,
  invitedById: string,
  options: InviteOptions = {}
): Promise<WorkspaceInvitation> {
  return prisma.workspaceInvitation.create({
    data: {
      workspaceId,
      email,
      invitedById,
      role: options.role ?? 'MEMBER',
      categoryScope: options.categoryScope ?? null,
      canApproveLegal: options.canApproveLegal ?? false,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    },
  })
}

type InviteValidation =
  | { valid: true; invitation: WorkspaceInvitation }
  | { valid: false; reason: 'not_found' | 'expired' | 'accepted' }

export async function validateInvitation(token: string): Promise<InviteValidation> {
  const record = await prisma.workspaceInvitation.findUnique({ where: { token } })
  if (!record) return { valid: false, reason: 'not_found' }
  if (record.acceptedAt) return { valid: false, reason: 'accepted' }
  if (record.expiresAt < new Date()) return { valid: false, reason: 'expired' }
  return { valid: true, invitation: record }
}

export type AcceptOptions = {
  canApproveLegal: boolean
  role: MemberRole
  categoryScope: ContractCategory | null
}

export async function acceptInvitation(
  invitationId: string,
  workspaceId: string,
  userId: string,
  options: AcceptOptions
): Promise<void> {
  await prisma.workspaceMember.create({
    data: {
      workspaceId,
      userId,
      role: options.role,
      categoryScope: options.categoryScope,
      canApproveLegal: options.canApproveLegal,
    },
  })
  await prisma.workspaceInvitation.update({
    where: { id: invitationId },
    data: { acceptedAt: new Date() },
  })
}

export async function getPendingInvitations(workspaceId: string): Promise<WorkspaceInvitation[]> {
  return prisma.workspaceInvitation.findMany({
    where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
}
```

- [ ] **Step 2: Update `lib/workspace/invite-actions.ts`**

```typescript
'use server'

import { acceptInvitation, validateInvitation } from './invitations'
import { createSupabaseServerClient } from '@/lib/auth/session'

export async function acceptInvitationAction(token: string): Promise<null | { error: string }> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const validation = await validateInvitation(token)
  if (!validation.valid) return { error: 'Invalid or expired invitation.' }

  const { invitation } = validation
  if (invitation.email !== user.email) return { error: 'This invitation was sent to a different email address.' }

  await acceptInvitation(invitation.id, invitation.workspaceId, user.id, {
    canApproveLegal: invitation.canApproveLegal,
    role: invitation.role,
    categoryScope: invitation.categoryScope,
  })
  return null
}
```

- [ ] **Step 3: Update `lib/workspace/__tests__/invitations.test.ts`**

Replace the `createInvitation` and `acceptInvitation` describe blocks:

```typescript
import { createInvitation, validateInvitation, acceptInvitation, getPendingInvitations } from '../invitations'
import { prisma } from '@/lib/db/client'
import type { WorkspaceInvitation, WorkspaceMember } from '@prisma/client'

jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceInvitation: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    workspaceMember: { create: jest.fn() },
  },
}))

beforeEach(() => jest.clearAllMocks())

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
const pastDate = new Date(Date.now() - 1000)

const mockInvitation: WorkspaceInvitation = {
  id: 'inv-1', workspaceId: 'ws-1', email: 'user@example.com',
  role: 'MEMBER', categoryScope: null, canApproveLegal: false,
  token: 'inv-tok-abc', invitedById: 'member-1', acceptedAt: null,
  expiresAt: futureDate, createdAt: new Date(),
}

describe('createInvitation', () => {
  it('creates invitation with 7-day expiry and default role MEMBER', async () => {
    jest.mocked(prisma.workspaceInvitation.create).mockResolvedValue(mockInvitation as unknown as WorkspaceInvitation)
    await createInvitation('ws-1', 'user@example.com', 'member-1')
    const call = jest.mocked(prisma.workspaceInvitation.create).mock.calls[0][0]
    expect(call.data).toMatchObject({
      workspaceId: 'ws-1',
      email: 'user@example.com',
      invitedById: 'member-1',
      role: 'MEMBER',
      categoryScope: null,
    })
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
    expect((call.data as { expiresAt: Date }).expiresAt.getTime()).toBeGreaterThan(Date.now() + sevenDaysMs - 5000)
  })

  it('creates invitation with specified role and categoryScope', async () => {
    jest.mocked(prisma.workspaceInvitation.create).mockResolvedValue(mockInvitation as unknown as WorkspaceInvitation)
    await createInvitation('ws-1', 'mgr@example.com', 'member-1', {
      role: 'MANAGER',
      categoryScope: 'EMPLOYMENT',
    })
    const call = jest.mocked(prisma.workspaceInvitation.create).mock.calls[0][0]
    expect(call.data).toMatchObject({ role: 'MANAGER', categoryScope: 'EMPLOYMENT' })
  })
})

describe('validateInvitation', () => {
  it('returns valid invitation', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue(mockInvitation as unknown as WorkspaceInvitation)
    const result = await validateInvitation('inv-tok-abc')
    expect(result).toEqual({ valid: true, invitation: mockInvitation })
  })

  it('returns invalid when not found', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue(null)
    expect(await validateInvitation('bad')).toEqual({ valid: false, reason: 'not_found' })
  })

  it('returns invalid when expired', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue({ ...mockInvitation, expiresAt: pastDate } as unknown as WorkspaceInvitation)
    expect(await validateInvitation('inv-tok-abc')).toEqual({ valid: false, reason: 'expired' })
  })

  it('returns invalid when already accepted', async () => {
    jest.mocked(prisma.workspaceInvitation.findUnique).mockResolvedValue({ ...mockInvitation, acceptedAt: new Date() } as unknown as WorkspaceInvitation)
    expect(await validateInvitation('inv-tok-abc')).toEqual({ valid: false, reason: 'accepted' })
  })
})

describe('acceptInvitation', () => {
  it('creates WorkspaceMember with role+categoryScope from invitation and marks accepted', async () => {
    jest.mocked(prisma.workspaceMember.create).mockResolvedValue({} as unknown as WorkspaceMember)
    jest.mocked(prisma.workspaceInvitation.update).mockResolvedValue({} as unknown as WorkspaceInvitation)
    await acceptInvitation('inv-1', 'ws-1', 'user-99', {
      canApproveLegal: false,
      role: 'MANAGER',
      categoryScope: 'EMPLOYMENT',
    })
    expect(prisma.workspaceMember.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: 'ws-1',
        userId: 'user-99',
        role: 'MANAGER',
        categoryScope: 'EMPLOYMENT',
      }),
    })
    expect(prisma.workspaceInvitation.update).toHaveBeenCalledWith({
      where: { id: 'inv-1' },
      data: { acceptedAt: expect.any(Date) },
    })
  })
})

describe('getPendingInvitations', () => {
  it('returns non-expired, non-accepted invitations', async () => {
    jest.mocked(prisma.workspaceInvitation.findMany).mockResolvedValue([mockInvitation] as unknown as WorkspaceInvitation[])
    const result = await getPendingInvitations('ws-1')
    expect(prisma.workspaceInvitation.findMany).toHaveBeenCalledWith({
      where: { workspaceId: 'ws-1', acceptedAt: null, expiresAt: { gt: expect.any(Date) } },
      orderBy: { createdAt: 'desc' },
    })
    expect(result).toHaveLength(1)
  })
})
```

- [ ] **Step 4: Write failing tests for team actions**

Create `lib/team/__tests__/actions.test.ts`:

```typescript
import { inviteMemberAction, updateMemberRoleAction, addParticipantAction, removeParticipantAction } from '../actions'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import * as invitations from '@/lib/workspace/invitations'

jest.mock('@/lib/auth/session')
jest.mock('@/lib/db/client', () => ({
  prisma: {
    workspaceMember: { findFirst: jest.fn(), update: jest.fn() },
    contractParticipant: { create: jest.fn(), delete: jest.fn() },
  },
}))
jest.mock('@/lib/workspace/invitations', () => ({
  createInvitation: jest.fn(),
}))

const mockAuth = { getUser: jest.fn() }
beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(createSupabaseServerClient).mockResolvedValue(
    { auth: mockAuth } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>
  )
})

const adminMember = {
  id: 'wm-admin', workspaceId: 'ws-1', userId: 'uid-admin',
  role: 'ADMIN' as const, categoryScope: null, canApproveLegal: false, createdAt: new Date(),
}
const hrManager = {
  id: 'wm-hr', workspaceId: 'ws-1', userId: 'uid-hr',
  role: 'MANAGER' as const, categoryScope: 'EMPLOYMENT' as const, canApproveLegal: false, createdAt: new Date(),
}

describe('inviteMemberAction', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await inviteMemberAction('test@example.com', 'MEMBER', null)
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('returns error when actor cannot manage the target role', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-hr' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    // Manager trying to invite a Manager (not allowed)
    const result = await inviteMemberAction('mgr@example.com', 'MANAGER', 'EMPLOYMENT')
    expect(result).toEqual({ error: 'You do not have permission to invite this role.' })
  })

  it('Admin can invite a Manager to any category', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(invitations.createInvitation).mockResolvedValue({} as never)
    const result = await inviteMemberAction('mgr@example.com', 'MANAGER', 'EMPLOYMENT')
    expect(result).toBeNull()
    expect(invitations.createInvitation).toHaveBeenCalledWith(
      'ws-1', 'mgr@example.com', 'wm-admin',
      expect.objectContaining({ role: 'MANAGER', categoryScope: 'EMPLOYMENT' })
    )
  })

  it('Manager can invite MEMBER to their own category', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-hr' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    jest.mocked(invitations.createInvitation).mockResolvedValue({} as never)
    const result = await inviteMemberAction('mbr@example.com', 'MEMBER', 'EMPLOYMENT')
    expect(result).toBeNull()
  })
})

describe('updateMemberRoleAction', () => {
  it('returns error when not admin', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-hr' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(hrManager as never)
    const result = await updateMemberRoleAction('wm-target', 'MANAGER', 'EMPLOYMENT')
    expect(result).toEqual({ error: 'Only Admins can change roles.' })
  })

  it('Admin can update member role and categoryScope', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.workspaceMember.update).mockResolvedValue({} as never)
    const result = await updateMemberRoleAction('wm-target', 'MANAGER', 'EMPLOYMENT')
    expect(result).toBeNull()
    expect(prisma.workspaceMember.update).toHaveBeenCalledWith({
      where: { id: 'wm-target' },
      data: { role: 'MANAGER', categoryScope: 'EMPLOYMENT' },
    })
  })
})

describe('addParticipantAction', () => {
  it('returns error when not authenticated', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null } })
    const result = await addParticipantAction('ct-1', 'wm-target', 'ASSIGNEE')
    expect(result).toEqual({ error: 'Not authenticated.' })
  })

  it('creates ContractParticipant when authorized', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contractParticipant.create).mockResolvedValue({} as never)
    const result = await addParticipantAction('ct-1', 'wm-target', 'ASSIGNEE')
    expect(result).toBeNull()
    expect(prisma.contractParticipant.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        contractId: 'ct-1',
        memberId: 'wm-target',
        accessLevel: 'ASSIGNEE',
        addedById: 'wm-admin',
      }),
    })
  })
})

describe('removeParticipantAction', () => {
  it('removes participant when authorized', async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: { id: 'uid-admin' } } })
    jest.mocked(prisma.workspaceMember.findFirst).mockResolvedValue(adminMember as never)
    jest.mocked(prisma.contractParticipant.delete).mockResolvedValue({} as never)
    const result = await removeParticipantAction('part-1')
    expect(result).toBeNull()
    expect(prisma.contractParticipant.delete).toHaveBeenCalledWith({ where: { id: 'part-1' } })
  })
})
```

- [ ] **Step 5: Run team actions tests — confirm they fail**

```bash
npx jest lib/team --no-coverage
```

Expected: cannot find module `../actions`.

- [ ] **Step 6: Create `lib/team/actions.ts`**

```typescript
'use server'

import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { canManageMember, canAddParticipant } from '@/lib/permissions'
import { createInvitation } from '@/lib/workspace/invitations'
import type { MemberRole, ContractCategory, ContractAccessLevel } from '@prisma/client'

type ActionResult = { error: string } | null

export async function inviteMemberAction(
  email: string,
  role: MemberRole,
  categoryScope: ContractCategory | null
): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const actor = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!actor) return { error: 'Not authenticated.' }

  if (!canManageMember(actor, role, categoryScope)) {
    return { error: 'You do not have permission to invite this role.' }
  }

  await createInvitation(actor.workspaceId, email, actor.id, { role, categoryScope })
  return null
}

export async function updateMemberRoleAction(
  targetMemberId: string,
  role: MemberRole,
  categoryScope: ContractCategory | null
): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const actor = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!actor) return { error: 'Not authenticated.' }

  if (actor.role !== 'ADMIN') return { error: 'Only Admins can change roles.' }

  await prisma.workspaceMember.update({
    where: { id: targetMemberId },
    data: { role, categoryScope },
  })
  return null
}

export async function addParticipantAction(
  contractId: string,
  targetMemberId: string,
  accessLevel: ContractAccessLevel
): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const actor = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!actor) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: actor.workspaceId },
    select: { id: true, ownerId: true, category: true },
  })
  if (!contract) return { error: 'Contract not found.' }

  if (!canAddParticipant(actor, contract)) {
    return { error: 'You do not have permission to add participants to this contract.' }
  }

  await prisma.contractParticipant.create({
    data: {
      contractId,
      memberId: targetMemberId,
      accessLevel,
      addedById: actor.id,
    },
  })
  return null
}

export async function removeParticipantAction(participantId: string): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const actor = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!actor) return { error: 'Not authenticated.' }

  await prisma.contractParticipant.delete({ where: { id: participantId } })
  return null
}
```

- [ ] **Step 7: Run all tests**

```bash
npm run test
```

Expected: all tests pass.

- [ ] **Step 8: Commit**

```bash
git add lib/workspace/invitations.ts lib/workspace/invite-actions.ts \
  lib/workspace/__tests__/invitations.test.ts \
  lib/team/actions.ts lib/team/__tests__/actions.test.ts
git commit -m "feat: team management actions — invite, update role, add/remove participants"
```

---

## Task 8: Update `/settings/team` Page

**Files:**
- Modify: `app/(dashboard)/settings/team/page.tsx`
- Create: `components/team-invite-form.tsx`

- [ ] **Step 1: Create `components/team-invite-form.tsx`**

```typescript
'use client'

import { useState, useActionState } from 'react'
import { inviteMemberAction } from '@/lib/team/actions'
import type { MemberRole, ContractCategory } from '@prisma/client'

const ROLES: MemberRole[] = ['ADMIN', 'MANAGER', 'MEMBER', 'VIEWER']
const CATEGORIES: ContractCategory[] = [
  'VENDOR_SUPPLIER', 'CLIENT_CUSTOMER', 'DISTRIBUTION_RESELLER',
  'LOAN_FINANCING', 'EMPLOYMENT', 'CONTRACTOR_FREELANCER', 'NDA',
  'TERMINATION_SETTLEMENT', 'LEASE_TENANCY', 'PARTNERSHIP_JV',
  'SHAREHOLDER_GOVERNANCE', 'OTHER',
]

type Props = { actorRole: MemberRole; actorCategoryScope: ContractCategory | null }

async function formAction(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const email = formData.get('email') as string
  const role = formData.get('role') as MemberRole
  const categoryScope = (formData.get('categoryScope') as ContractCategory | '') || null
  return inviteMemberAction(email, role, categoryScope)
}

export function TeamInviteForm({ actorRole, actorCategoryScope }: Props) {
  const [state, action, pending] = useActionState(formAction, null)
  const [selectedRole, setSelectedRole] = useState<MemberRole>('MEMBER')

  const allowedRoles = actorRole === 'ADMIN'
    ? ROLES
    : ROLES.filter(r => r === 'MEMBER' || r === 'VIEWER')

  const needsCategory = selectedRole === 'MANAGER' || selectedRole === 'VIEWER'

  return (
    <form action={action} className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-700">Invite Member</h3>
      {state?.error && (
        <p className="text-sm text-red-600">{state.error}</p>
      )}
      <div>
        <label className="block text-xs text-gray-500 mb-1">Email</label>
        <input
          name="email"
          type="email"
          required
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          placeholder="colleague@example.com"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500 mb-1">Role</label>
        <select
          name="role"
          defaultValue="MEMBER"
          onChange={e => setSelectedRole(e.target.value as MemberRole)}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
        >
          {allowedRoles.map(r => (
            <option key={r} value={r}>{r.charAt(0) + r.slice(1).toLowerCase()}</option>
          ))}
        </select>
      </div>
      {needsCategory && (
        <div>
          <label className="block text-xs text-gray-500 mb-1">Category</label>
          <select
            name="categoryScope"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            {(actorRole === 'ADMIN' ? CATEGORIES : (actorCategoryScope ? [actorCategoryScope] : [])).map(c => (
              <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full bg-gray-900 text-white text-sm rounded-lg px-4 py-2 hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? 'Sending…' : 'Send Invitation'}
      </button>
    </form>
  )
}
```

- [ ] **Step 2: Replace `app/(dashboard)/settings/team/page.tsx`**

```typescript
import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getPendingInvitations } from '@/lib/workspace/invitations'
import { TeamInviteForm } from '@/components/team-invite-form'

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin', MANAGER: 'Manager', MEMBER: 'Member', VIEWER: 'Viewer',
}

export default async function TeamSettingsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const currentMember = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!currentMember) notFound()

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: currentMember.workspaceId },
    orderBy: { createdAt: 'asc' },
  })

  const pendingInvitations = await getPendingInvitations(currentMember.workspaceId)

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const membersWithEmail = await Promise.all(
    members.map(async (m) => {
      const { data } = await supabaseAdmin.auth.admin.getUserById(m.userId)
      return { ...m, email: data?.user?.email ?? m.userId }
    })
  )

  const canInvite = currentMember.role === 'ADMIN' || currentMember.role === 'MANAGER'

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-gray-900 mb-1">Team</h1>
        <p className="text-sm text-gray-500">Manage workspace members and invitations.</p>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Members</h2>
        <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
          {membersWithEmail.map(m => (
            <div key={m.id} className="flex items-center justify-between px-5 py-4">
              <div>
                <p className="text-sm text-gray-900">{m.email}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {ROLE_LABELS[m.role] ?? m.role}
                  {m.categoryScope ? ` — ${m.categoryScope.replace(/_/g, ' ')}` : ''}
                  {m.canApproveLegal ? ' · Legal Approver' : ''}
                </p>
              </div>
              {m.id === currentMember.id && (
                <span className="text-xs text-gray-400">You</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Pending Invitations</h2>
        {pendingInvitations.length === 0 ? (
          <p className="text-xs text-gray-400">No pending invitations.</p>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
            {pendingInvitations.map(inv => (
              <div key={inv.id} className="flex items-center justify-between px-5 py-4">
                <div>
                  <p className="text-sm text-gray-900">{inv.email}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {ROLE_LABELS[inv.role] ?? inv.role}
                    {inv.categoryScope ? ` — ${inv.categoryScope.replace(/_/g, ' ')}` : ''}
                    {' · '}Expires {new Date(inv.expiresAt).toLocaleDateString('en-NG')}
                  </p>
                </div>
                <span className="text-xs text-amber-600 bg-amber-50 border border-amber-100 px-2 py-1 rounded-full">
                  Pending
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {canInvite && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <TeamInviteForm
            actorRole={currentMember.role}
            actorCategoryScope={currentMember.categoryScope}
          />
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Run build**

```bash
npm run build
```

Expected: clean compile. Fix any TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add components/team-invite-form.tsx app/(dashboard)/settings/team/page.tsx
git commit -m "feat: redesign team settings page with role badges and invite form"
```

---

## Task 9: ParticipantsPanel + Contract Detail + Contracts List

**Files:**
- Create: `components/participants-panel.tsx`
- Modify: `app/(dashboard)/contracts/[id]/page.tsx`
- Modify: `app/(dashboard)/contracts/page.tsx`

- [ ] **Step 1: Create `components/participants-panel.tsx`**

```typescript
'use client'

import { useActionState } from 'react'
import { addParticipantAction, removeParticipantAction } from '@/lib/team/actions'
import type { ContractAccessLevel } from '@prisma/client'

type Participant = {
  id: string
  memberId: string
  accessLevel: ContractAccessLevel
  memberEmail: string
}

type AvailableMember = { id: string; email: string }

type Props = {
  contractId: string
  canManage: boolean
  participants: Participant[]
  availableMembers: AvailableMember[]
}

async function addAction(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const contractId = formData.get('contractId') as string
  const memberId = formData.get('memberId') as string
  const accessLevel = formData.get('accessLevel') as ContractAccessLevel
  return addParticipantAction(contractId, memberId, accessLevel)
}

async function removeAction(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const participantId = formData.get('participantId') as string
  return removeParticipantAction(participantId)
}

function AddParticipantForm({
  contractId,
  availableMembers,
}: {
  contractId: string
  availableMembers: AvailableMember[]
}) {
  const [state, action, pending] = useActionState(addAction, null)
  if (availableMembers.length === 0) return null
  return (
    <form action={action} className="mt-3 space-y-2">
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
      <input type="hidden" name="contractId" value={contractId} />
      <select name="memberId" className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs">
        {availableMembers.map(m => (
          <option key={m.id} value={m.id}>{m.email}</option>
        ))}
      </select>
      <select name="accessLevel" className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs">
        <option value="ASSIGNEE">Assignee (can edit)</option>
        <option value="VIEWER">Viewer (read-only)</option>
      </select>
      <button
        type="submit"
        disabled={pending}
        className="w-full bg-gray-900 text-white text-xs rounded-lg px-3 py-1.5 hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? 'Adding…' : 'Add Participant'}
      </button>
    </form>
  )
}

function RemoveParticipantButton({ participantId }: { participantId: string }) {
  const [, action, pending] = useActionState(removeAction, null)
  return (
    <form action={action}>
      <input type="hidden" name="participantId" value={participantId} />
      <button
        type="submit"
        disabled={pending}
        className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
      >
        Remove
      </button>
    </form>
  )
}

export function ParticipantsPanel({
  contractId,
  canManage,
  participants,
  availableMembers,
}: Props) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Participants</h3>

      {participants.length === 0 ? (
        <p className="text-xs text-gray-400">No participants added.</p>
      ) : (
        <ul className="space-y-2">
          {participants.map(p => (
            <li key={p.id} className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-800">{p.memberEmail}</p>
                <p className="text-xs text-gray-400">
                  {p.accessLevel === 'ASSIGNEE' ? 'Assignee' : 'Viewer'}
                </p>
              </div>
              {canManage && <RemoveParticipantButton participantId={p.id} />}
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <AddParticipantForm contractId={contractId} availableMembers={availableMembers} />
      )}
    </div>
  )
}
```

- [ ] **Step 2: Update `app/(dashboard)/contracts/[id]/page.tsx`**

```typescript
import { redirect } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractById } from '@/lib/contracts/queries'
import { canViewContract, canAddParticipant } from '@/lib/permissions'
import { ContractDetail } from '@/components/contract-detail'
import ExternalReviewPanel from '@/components/external-review-panel'
import SignaturePanel from '@/components/signature-panel'
import { ParticipantsPanel } from '@/components/participants-panel'
import { getContractReviewTokens } from '@/lib/legal/review-tokens'

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) redirect('/login')

  const contract = await getContractById(id, member.workspaceId)
  if (!contract) redirect('/contracts')

  // Permission check: redirect silently if member cannot view this contract
  if (!canViewContract(member, contract, contract.participants)) {
    redirect('/contracts')
  }

  const canManage = canAddParticipant(member, contract)
  const reviewTokens = await getContractReviewTokens(contract.id)

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Build participants list with emails for display
  const participantsWithEmail = await Promise.all(
    contract.participants.map(async p => {
      const participantMember = await prisma.workspaceMember.findFirst({ where: { id: p.memberId } })
      if (!participantMember) return { ...p, memberEmail: p.memberId }
      const { data } = await supabaseAdmin.auth.admin.getUserById(participantMember.userId)
      return { ...p, memberEmail: data?.user?.email ?? p.memberId }
    })
  )

  // Fetch available members for participant picker (only if canManage)
  let availableMembers: { id: string; email: string }[] = []
  if (canManage) {
    const allMembers = await prisma.workspaceMember.findMany({
      where: { workspaceId: member.workspaceId },
    })
    const participantMemberIds = new Set(contract.participants.map(p => p.memberId))
    const nonParticipants = allMembers.filter(m => !participantMemberIds.has(m.id) && m.id !== member.id)
    availableMembers = await Promise.all(
      nonParticipants.map(async m => {
        const { data } = await supabaseAdmin.auth.admin.getUserById(m.userId)
        return { id: m.id, email: data?.user?.email ?? m.userId }
      })
    )
  }

  return (
    <div className="space-y-6">
      <ContractDetail contract={contract} />
      <div className="max-w-sm space-y-4">
        <ExternalReviewPanel contractId={contract.id} existingTokens={reviewTokens} />
        <SignaturePanel
          contractId={contract.id}
          contractStatus={contract.status}
          counterpartyEmail={contract.counterparty.contactInfo}
          signedFileUrl={contract.signedFileUrl}
          docusealSubmissionId={contract.docusealSubmissionId}
        />
        <ParticipantsPanel
          contractId={contract.id}
          canManage={canManage}
          participants={participantsWithEmail}
          availableMembers={availableMembers}
        />
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Update `app/(dashboard)/contracts/page.tsx`**

```typescript
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractListForMember } from '@/lib/contracts/list-query'
import { ContractRepositoryClient } from '@/components/contract-repository-client'

export default async function ContractsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) redirect('/login')

  const contracts = await getContractListForMember(member.id, member.workspaceId)

  return <ContractRepositoryClient contracts={contracts} />
}
```

- [ ] **Step 4: Run all tests**

```bash
npm run test
```

Expected: all tests pass.

- [ ] **Step 5: Run build**

```bash
npm run build
```

Expected: clean compile.

- [ ] **Step 6: Commit**

```bash
git add components/participants-panel.tsx \
  app/(dashboard)/contracts/[id]/page.tsx \
  app/(dashboard)/contracts/page.tsx
git commit -m "feat: ParticipantsPanel on contract detail; contracts list uses role-aware query"
```

---

## Follow-on: RLS WITH CHECK Fix (separate milestone)

After verifying this milestone end-to-end, add `WITH CHECK` clauses to the RLS policies on `contracts`, `counterparties`, and `status_events`. This closes the known gap where INSERTs/UPDATEs bypass row-level security on the Supabase JS client path. It is intentionally deferred to keep this milestone focused.
