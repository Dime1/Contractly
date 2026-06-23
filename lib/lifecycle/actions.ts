'use server'

import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { assertCanEdit } from '@/lib/contracts/queries'
import { canTransition } from '@/lib/lifecycle/state-machine'
import type { ContractStatus } from '@prisma/client'

type TransitionState = { error: string } | null

export async function applyStatusTransition(
  contractId: string,
  toStatus: ContractStatus,
  note?: string
): Promise<TransitionState> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  // TODO: support multi-workspace users by threading workspaceId through session context
  let member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) {
    const workspace = await prisma.workspace.create({
      data: {
        name: `${user.email}'s workspace`,
        members: { create: { userId: user.id, role: 'MEMBER' } },
      },
      include: { members: true },
    })
    member = workspace.members[0]
  }

  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to update this contract.' }
  }

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
    select: { id: true, status: true },
  })
  if (!contract) return { error: 'Contract not found.' }

  if (!canTransition(contract.status, toStatus)) {
    return { error: `Cannot transition from ${contract.status} to ${toStatus}.` }
  }

  if (toStatus === 'INACTIVE_TERMINATED' && !note?.trim()) {
    return { error: 'Termination note is required.' }
  }

  try {
    await prisma.$transaction([
      prisma.contract.update({
        where: { id: contractId },
        data: { status: toStatus },
      }),
      prisma.statusEvent.create({
        data: {
          contractId,
          fromStatus: contract.status,
          toStatus,
          triggeredBy: 'user',
          triggeredByUserId: user.id,
          note: note ?? null,
        },
      }),
    ])
    return null
  } catch {
    return { error: 'Failed to update contract status. Please try again.' }
  }
}
