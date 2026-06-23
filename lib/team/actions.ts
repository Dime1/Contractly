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
    where: { id: targetMemberId, workspaceId: actor.workspaceId },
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

  const participant = await prisma.contractParticipant.findFirst({
    where: { id: participantId },
    include: { contract: { select: { id: true, ownerId: true, category: true, workspaceId: true } } },
  })
  if (!participant || participant.contract.workspaceId !== actor.workspaceId) {
    return { error: 'Participant not found.' }
  }

  if (!canAddParticipant(actor, participant.contract)) {
    return { error: 'You do not have permission to remove participants from this contract.' }
  }

  await prisma.contractParticipant.delete({ where: { id: participantId } })
  return null
}
