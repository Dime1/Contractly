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
