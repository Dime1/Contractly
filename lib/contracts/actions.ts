'use server'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'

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

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) return { error: 'Workspace not found.' }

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
  } catch (e) {
    console.error('[createContract]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}`)
}
