'use server'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'
import { uploadContractFile } from '@/lib/storage/contract-files'
import { assertCanEdit } from '@/lib/contracts/queries'

type ActionState = { error: string } | null

export async function createContract(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated.' }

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

  const title = formData.get('title') as string
  const category = formData.get('category') as ContractCategory
  const counterpartyName = formData.get('counterparty_name') as string
  const counterpartyRole = formData.get('counterparty_role') as CounterpartyRole
  const counterpartyContact = formData.get('counterparty_contact') as string
  const effectiveDateStr = formData.get('effective_date') as string
  const endDateStr = formData.get('end_date') as string
  const termLengthStr = formData.get('term_length_months') as string
  const renewalType = formData.get('renewal_type') as RenewalType
  const noticePeriodStr = formData.get('notice_period_days') as string
  const contractValueStr = formData.get('contract_value') as string

  if (!title || !category || !counterpartyName || !counterpartyRole || !effectiveDateStr || !renewalType) {
    return { error: 'Please fill in all required fields.' }
  }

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

  redirect(`/contracts/${contractId}`)
}

export async function updateContractMetadata(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Not authenticated.' }

  const contractId = formData.get('contractId') as string
  if (!contractId) return { error: 'Missing contract ID.' }

  // Permission check
  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to edit this contract.' }
  }

  // Verify workspace ownership
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
  })
  if (!contract) return { error: 'Contract not found.' }

  const title = formData.get('title') as string
  const effectiveDateStr = formData.get('effective_date') as string
  const endDateStr = formData.get('end_date') as string
  const termLengthStr = formData.get('term_length_months') as string
  const renewalType = formData.get('renewal_type') as RenewalType
  const noticePeriodStr = formData.get('notice_period_days') as string
  const contractValueStr = formData.get('contract_value') as string

  if (!title || !effectiveDateStr || !renewalType) {
    return { error: 'Title, effective date, and renewal type are required.' }
  }

  await prisma.contract.update({
    where: { id: contractId },
    data: {
      title,
      effectiveDate: new Date(effectiveDateStr),
      endDate: endDateStr ? new Date(endDateStr) : null,
      termLengthMonths: termLengthStr ? parseInt(termLengthStr, 10) : null,
      renewalType,
      noticePeriodDays: noticePeriodStr ? parseInt(noticePeriodStr, 10) : 30,
      contractValueKobo: contractValueStr
        ? Math.round(parseFloat(contractValueStr) * 100)
        : null,
    },
  })

  redirect(`/contracts/${contractId}`)
}

export async function renewContract(contractId: string): Promise<{ error: string } | null> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Not authenticated.' }

  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to renew this contract.' }
  }

  const original = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
    include: { counterparty: true },
  })
  if (!original) return { error: 'Contract not found.' }
  if (original.status !== 'ACTIVE') return { error: 'Only active contracts can be renewed.' }

  let newContractId: string
  try {
    const newContract = await prisma.contract.create({
      data: {
        workspaceId: original.workspaceId,
        title: `${original.title} (Renewal)`,
        category: original.category,
        counterpartyId: original.counterpartyId,
        renewalType: original.renewalType,
        effectiveDate: original.endDate ?? new Date(),
        endDate: null,
        termLengthMonths: original.termLengthMonths,
        noticePeriodDays: original.noticePeriodDays,
        contractValueKobo: original.contractValueKobo,
        ownerId: original.ownerId,
        renewedFromId: original.id,
        startingPoint: original.startingPoint,
        statusEvents: {
          create: {
            toStatus: 'DRAFT',
            triggeredBy: 'user',
            triggeredByUserId: user.id,
            note: `Renewal of contract: ${original.title}`,
          },
        },
      },
    })
    newContractId = newContract.id

    await prisma.contract.update({
      where: { id: original.id },
      data: { status: 'INACTIVE_SUPERSEDED' },
    })

    await prisma.statusEvent.create({
      data: {
        contractId: original.id,
        fromStatus: 'ACTIVE',
        toStatus: 'INACTIVE_SUPERSEDED',
        triggeredBy: 'user',
        triggeredByUserId: user.id,
        note: `Superseded by renewal contract: ${newContract.id}`,
      },
    })
  } catch (e) {
    console.error('[renewContract]', e)
    return { error: 'Failed to create renewal contract. Please try again.' }
  }

  redirect(`/contracts/${newContractId}`)
}

export async function deleteContract(contractId: string): Promise<{ error: string } | null> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Not authenticated.' }

  // Only ADMINs and the contract owner can delete
  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
  })
  if (!contract) return { error: 'Contract not found.' }

  const isOwner = contract.ownerId === member.id
  const isAdmin = member.role === 'ADMIN'
  if (!isOwner && !isAdmin) {
    return { error: 'Only the contract owner or an admin can delete a contract.' }
  }

  await prisma.contract.delete({ where: { id: contractId } })
  redirect('/contracts')
}
