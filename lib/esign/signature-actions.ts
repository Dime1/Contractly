'use server'

import React from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { assertCanEdit } from '@/lib/contracts/queries'
import { uploadPdfTemplate, createSubmission } from '@/lib/esign/docuseal'
import { ContractPdf } from '@/lib/pdf/contract-pdf'
import { canTransition } from '@/lib/lifecycle/state-machine'

type ActionError = { error: string }

export async function sendForSignature(
  contractId: string,
  signerEmail: string,
  signerName: string
): Promise<null | ActionError> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Not authenticated.' }

  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to update this contract.' }
  }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) {
    return { error: 'Contract not found.' }
  }

  if (!canTransition(contract.status, 'PENDING_SIGNATURE')) {
    return { error: `Cannot send for signature from status ${contract.status}.` }
  }

  const sections = await prisma.contractSection.findMany({
    where: { contractId },
    orderBy: { order: 'asc' },
  })

  const counterparty = await prisma.counterparty.findUnique({
    where: { id: contract.counterpartyId },
  })

  try {
    const buffer = await renderToBuffer(
      React.createElement(ContractPdf, {
        title: contract.title,
        category: contract.category,
        counterpartyName: counterparty?.name ?? 'Counterparty',
        createdAt: contract.createdAt,
        sections,
        legalApprovalStatus: contract.legalApprovalStatus,
        legalApprovedAt: contract.legalApprovedAt,
      })
    )

    const templateId = await uploadPdfTemplate(Buffer.from(buffer), contract.title)
    const { submissionId } = await createSubmission(templateId, { email: signerEmail, name: signerName })

    await prisma.contract.update({
      where: { id: contractId },
      data: { docusealSubmissionId: submissionId, status: 'PENDING_SIGNATURE' },
    })

    await prisma.statusEvent.create({
      data: {
        contractId,
        fromStatus: contract.status,
        toStatus: 'PENDING_SIGNATURE',
        triggeredBy: 'user',
        triggeredByUserId: user.id,
        note: `Sent for signature to ${signerEmail}`,
      },
    })

    return null
  } catch (e) {
    console.error('[sendForSignature]', e)
    return { error: 'Failed to send for signature. Please try again.' }
  }
}
