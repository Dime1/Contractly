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
