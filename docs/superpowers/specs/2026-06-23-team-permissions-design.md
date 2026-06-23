# Team & Permissions — Module 9 Design Spec

**Date:** 2026-06-23
**Status:** Approved
**PRD reference:** Section 6.12

---

## 1. Context

MVP-1 gave every workspace member full access to everything. This milestone introduces a proper role-based access control (RBAC) system with category scoping and contract-level participant grants.

Multi-tenancy model: each business is a **Workspace**. All roles, permissions, and visibility rules operate within a single workspace and never cross workspace boundaries. Existing workspace-level RLS policies remain unchanged by this milestone; a follow-on milestone will add the missing `WITH CHECK` clauses to RLS policies.

---

## 2. Roles

Four roles, stored as a `MemberRole` enum on `WorkspaceMember`:

| Role | Default visibility | Can create/edit | Can manage team |
|---|---|---|---|
| **ADMIN** | All contracts in workspace | All contracts | Full — all roles, all categories |
| **MANAGER** | All contracts in their `categoryScope` + owned + participant | Contracts in their category, owned, or ASSIGNEE participant | Invite MEMBER/VIEWER into own category only |
| **MEMBER** | Contracts they own + participant | Owned contracts + ASSIGNEE participant contracts | None |
| **VIEWER** | All contracts in their `categoryScope` + participant | None (read-only everywhere) | None |

**Category scope:** Managers and Viewers have exactly one `categoryScope` (`ContractCategory` enum value). Admins and Members have `categoryScope = null`.

---

## 3. Contract-level participants

Any contract has up to three access slots:

| Slot | Who | Rights |
|---|---|---|
| **Owner** | Set at creation, reassignable by Admin | Full edit on that contract |
| **Assignee(s)** | Explicitly added via `ContractParticipant` with `accessLevel = ASSIGNEE` | Edit on that contract only |
| **Viewer participants** | Explicitly added via `ContractParticipant` with `accessLevel = VIEWER` | Read-only on that contract only |

Participants override the default role rules — a MEMBER who is added as an ASSIGNEE on a Finance contract can edit it, even though they have no category-scoped access to Finance.

**Who can add participants to a contract:**

| Actor role | Can add participants when… |
|---|---|
| ADMIN | Always |
| MANAGER | Contract is in their `categoryScope`, OR they are the contract Owner |
| MEMBER | They are the contract Owner |
| VIEWER | Never |

---

## 4. Permission rules (pure functions)

All four functions live in `lib/permissions/index.ts` and take plain objects — no DB calls.

### `canViewContract(member, contract, participants)`
- ADMIN → `true`
- MANAGER → `contract.category === member.categoryScope` OR `contract.ownerId === member.id` OR `participants.some(p => p.memberId === member.id)`
- MEMBER → `contract.ownerId === member.id` OR `participants.some(p => p.memberId === member.id)`
- VIEWER → `contract.category === member.categoryScope` OR `participants.some(p => p.memberId === member.id)`

### `canEditContract(member, contract, participants)`
- ADMIN → `true`
- MANAGER → `contract.category === member.categoryScope` OR `contract.ownerId === member.id` OR `participants.some(p => p.memberId === member.id && p.accessLevel === 'ASSIGNEE')`
- MEMBER → `contract.ownerId === member.id` OR `participants.some(p => p.memberId === member.id && p.accessLevel === 'ASSIGNEE')`
- VIEWER → `false`

### `canAddParticipant(actor, contract)`
- ADMIN → `true`
- MANAGER → `contract.category === actor.categoryScope` OR `contract.ownerId === actor.id`
- MEMBER → `contract.ownerId === actor.id`
- VIEWER → `false`

### `canManageMember(actor, targetRole, targetCategoryScope)`
- ADMIN → `true`
- MANAGER → `targetRole === 'MEMBER' || targetRole === 'VIEWER'` AND `targetCategoryScope === actor.categoryScope`
- MEMBER / VIEWER → `false`

---

## 5. Schema changes

### `MemberRole` enum (new)
```prisma
enum MemberRole {
  ADMIN
  MANAGER
  MEMBER
  VIEWER
}
```

### `ContractAccessLevel` enum (new)
```prisma
enum ContractAccessLevel {
  ASSIGNEE
  VIEWER
}
```

### `WorkspaceMember` changes
- `role String @default("member")` → `role MemberRole @default(MEMBER)`
- Add: `categoryScope ContractCategory? @map("category_scope")`
- `canApproveLegal Boolean` — unchanged (independent of RBAC)

**Data migration:** existing `role = "member"` → `MEMBER`. No existing rows have `role = "admin"` unless manually set; those map to `ADMIN`.

### `ContractParticipant` (new table)
```prisma
model ContractParticipant {
  id          String              @id @default(cuid())
  contractId  String              @map("contract_id")
  memberId    String              @map("member_id")
  accessLevel ContractAccessLevel @map("access_level")
  addedById   String              @map("added_by_id")
  createdAt   DateTime            @default(now()) @map("created_at")

  contract    Contract            @relation(fields: [contractId], references: [id], onDelete: Cascade)
  member      WorkspaceMember     @relation("ParticipantMember", fields: [memberId], references: [id], onDelete: Cascade)
  addedBy     WorkspaceMember     @relation("ParticipantAddedBy", fields: [addedById], references: [id])

  @@unique([contractId, memberId])
  @@index([contractId])
  @@index([memberId])
  @@map("contract_participants")
}
```

### `WorkspaceInvitation` changes
- Add: `role MemberRole @default(MEMBER)`
- Add: `categoryScope ContractCategory? @map("category_scope")`
- Keep: `canApproveLegal Boolean`

### `Contract` changes
- Add relation: `participants ContractParticipant[]`

---

## 6. Application layer

### `lib/permissions/index.ts`
Four pure exported functions as specified in Section 4. No imports from Prisma or Next.js.

### `lib/contracts/queries.ts`
- `getContractListForMember(memberId, workspaceId)` — fetches the member's role + categoryScope, then builds a Prisma `OR` where clause:
  - ADMIN: no filter beyond workspaceId
  - MANAGER: `category = categoryScope` OR `ownerId = memberId` OR participant JOIN
  - MEMBER: `ownerId = memberId` OR participant JOIN
  - VIEWER: `category = categoryScope` OR participant JOIN
- Returns contracts with their participants pre-loaded (needed for permission checks on detail page)

### `lib/contracts/actions.ts`
- Every mutating Server Action calls `assertCanEdit(memberId, contractId)` at the top. Throws `Forbidden` if denied; the action returns an error state to the UI.

### `lib/team/actions.ts`
- `inviteMemberAction` — calls `assertCanManageTeam` before creating `WorkspaceInvitation`
- `updateMemberRoleAction` — Admin only; updates `role` and `categoryScope`
- `addParticipantAction` — calls `assertCanEdit` / `canAddParticipant` check before creating `ContractParticipant`
- `removeParticipantAction` — same gate

---

## 7. UI surfaces

### `/settings/team`
- Member rows: role badge + category scope label (e.g. "Manager — Employment")
- Admin: Edit button on all rows (role + category reassignment)
- Manager: Edit button on MEMBER/VIEWER rows in their own category only
- "Invite Member" form: adds Role dropdown + Category field (shown when role is MANAGER or VIEWER)
- Pending invitations show invited role + category

### Contract detail page — Participants panel
- Shows in the sidebar alongside Status and Signature panels
- Lists Assignees and Viewers by display name
- "Add Participant" button visible only to those who `canAddParticipant` (Admin, scoped Manager, Owner)
- Member picker filtered to workspace members; access level selector (Assignee / Viewer)
- Remove button visible to the same set who can add

### Contract create/edit form
- Owner field: pre-filled with current user; Admin can reassign to any workspace member
- Optional participant picker at creation time (same component as detail panel)

### Access-denied behaviour
- `getContractListForMember` silently filters — no 403s, user just doesn't see the contract
- Direct URL to an inaccessible contract → redirect to `/contracts` with no error message (no information leakage)

---

## 8. Testing

### Unit tests — `lib/permissions/__tests__/permissions.test.ts`
Full matrix for each function:
- `canViewContract`: 12 cases (4 roles × own / category / participant / denied)
- `canEditContract`: same matrix; VIEWER always false
- `canAddParticipant`: 5 cases (one per role + Manager other-category)
- `canManageMember`: Admin unrestricted, Manager same-category only, Member/Viewer denied

### Integration tests — `lib/contracts/__tests__/queries.test.ts`
- Seed one contract per category; assert each role returns only the correct subset from `getContractListForMember`

### No new E2E tests
Permission rules are fully covered by unit tests. Existing smoke test is unchanged.

---

## 9. Follow-on: RLS WITH CHECK fix

Immediately after this milestone, a separate migration adds `WITH CHECK` clauses to existing RLS policies on `contracts`, `counterparties`, and `status_events`. This closes the known gap where INSERT/UPDATE rows are not validated against RLS on the Supabase JS client path. It is deliberately deferred from this milestone to keep scope contained.

---

## 10. Known gaps / out of scope

- Multi-workspace support (a user belonging to more than one workspace): all Server Actions still use `workspaceMember.findFirst`. Noted as a post-MVP gap.
- Granular per-field edit restrictions (e.g. only Finance can change contract value): not in scope.
- Audit log of permission changes: not in scope for this milestone.
