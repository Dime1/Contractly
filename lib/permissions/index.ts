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
