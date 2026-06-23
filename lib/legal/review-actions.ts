'use server'

import { createClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { generateReviewToken, validateReviewToken, useReviewToken, revokeReviewToken } from '@/lib/legal/review-tokens'
import { createInvitation } from '@/lib/workspace/invitations'
import {
  sendReviewLinkEmail,
  sendContractApprovedByExternalEmail,
  sendWorkspaceInvitationEmail,
} from '@/lib/email/external-review-notifications'

type ActionError = { error: string }

async function getAuthMember() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { user: null, member: null }
  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  return { user, member }
}

export async function generateReviewLink(
  contractId: string,
  recipientEmail?: string
): Promise<{ url: string } | ActionError> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  try {
    const reviewToken = await generateReviewToken(contractId, member.id)
    const url = `${process.env.NEXT_PUBLIC_APP_URL}/review/${reviewToken.token}`

    if (recipientEmail) {
      await Promise.resolve(sendReviewLinkEmail({
        to: recipientEmail,
        contractTitle: contract.title,
        reviewUrl: url,
        senderName: user.email ?? 'A Contractly user',
      })).catch(console.error)
    }

    return { url }
  } catch (e) {
    console.error('[generateReviewLink]', e)
    return { error: 'Failed to generate review link.' }
  }
}

export async function revokeReviewLink(
  tokenId: string,
  contractId: string
): Promise<null | ActionError> {
  const { member } = await getAuthMember()
  if (!member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  await revokeReviewToken(tokenId)
  return null
}

export async function inviteLegalMember(
  contractId: string,
  email: string
): Promise<null | ActionError> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  if (member.role !== 'ADMIN' && member.role !== 'MANAGER') {
    return { error: 'Only Admins and Managers can invite legal reviewers.' }
  }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  try {
    const workspace = await prisma.workspace.findUnique({ where: { id: member.workspaceId } })
    const invitation = await createInvitation(member.workspaceId, email, member.id)
    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/${invitation.token}`

    await Promise.resolve(sendWorkspaceInvitationEmail({
      to: email,
      workspaceName: workspace?.name ?? 'your workspace',
      inviterName: user.email ?? 'A team member',
      inviteUrl,
    })).catch(console.error)

    return null
  } catch (e) {
    console.error('[inviteLegalMember]', e)
    return { error: 'Failed to send invitation.' }
  }
}

export async function approveViaToken(token: string): Promise<null | ActionError> {
  const validation = await validateReviewToken(token)
  if (!validation.valid) {
    const messages = {
      not_found: 'This review link is invalid.',
      expired: 'This review link has expired.',
      used: 'This contract has already been reviewed.',
      revoked: 'This review link has been revoked.',
    }
    return { error: messages[validation.reason] }
  }

  const { token: tokenRecord } = validation

  try {
    await useReviewToken(tokenRecord.id)
    await prisma.contract.update({
      where: { id: tokenRecord.contractId },
      data: { legalApprovalStatus: 'APPROVED', legalApprovedAt: new Date() },
    })

    const contract = await prisma.contract.findUnique({
      where: { id: tokenRecord.contractId },
      include: { owner: { select: { userId: true } } },
    })

    if (contract) {
      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      const { data: ownerData } = await supabaseAdmin.auth.admin.getUserById(contract.owner.userId)
      const ownerEmail = ownerData?.user?.email
      if (ownerEmail) {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ''
        await Promise.resolve(sendContractApprovedByExternalEmail({
          to: ownerEmail,
          contractTitle: contract.title,
          contractUrl: `${appUrl}/contracts/${contract.id}`,
        })).catch(console.error)
      }
    }

    return null
  } catch (e) {
    console.error('[approveViaToken]', e)
    return { error: 'Failed to record approval.' }
  }
}
