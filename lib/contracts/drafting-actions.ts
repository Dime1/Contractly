'use server'

import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getSectionsFromTemplate, saveSections } from '@/lib/contracts/sections'
import { generateContractSections, improveSection } from '@/lib/ai/generate-contract'
import { requiresLegalApproval } from '@/lib/workflow/rules'
import { submitForLegalReview, autoApprove, requestOverride as requestOverrideFn } from '@/lib/legal/approval'
import { assertCanEdit } from '@/lib/contracts/queries'
import type { ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'
import type { AiQuestionnaire } from '@/lib/ai/generate-contract'
import type { SectionInput } from '@/lib/contracts/sections'

type ActionState = { error: string } | null

async function getAuthMember() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { user: null, member: null }
  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  return { user, member }
}

type ContractMeta = {
  title: string
  category: ContractCategory
  counterpartyName: string
  counterpartyRole: CounterpartyRole
  counterpartyContact?: string
  effectiveDate: string
  endDate?: string
  termLengthMonths?: number
  renewalType: RenewalType
  noticePeriodDays?: number
  contractValueKobo?: number
}

function parseMetaFromForm(formData: FormData): ContractMeta | null {
  const title = formData.get('title') as string
  const category = formData.get('category') as ContractCategory
  const counterpartyName = formData.get('counterparty_name') as string
  const counterpartyRole = formData.get('counterparty_role') as CounterpartyRole
  const effectiveDate = formData.get('effective_date') as string
  const renewalType = formData.get('renewal_type') as RenewalType
  if (!title || !category || !counterpartyName || !counterpartyRole || !effectiveDate || !renewalType) return null

  const endDateStr = formData.get('end_date') as string
  const termStr = formData.get('term_length_months') as string
  const noticeStr = formData.get('notice_period_days') as string
  const valueStr = formData.get('contract_value') as string
  const contact = formData.get('counterparty_contact') as string

  return {
    title, category, counterpartyName, counterpartyRole,
    counterpartyContact: contact || undefined,
    effectiveDate,
    endDate: endDateStr || undefined,
    termLengthMonths: termStr ? parseInt(termStr, 10) : undefined,
    renewalType,
    noticePeriodDays: noticeStr ? parseInt(noticeStr, 10) : 30,
    contractValueKobo: valueStr ? Math.round(parseFloat(valueStr) * 100) : undefined,
  }
}

async function createContractRecord(
  member: { id: string; workspaceId: string },
  meta: ContractMeta,
  startingPoint: 'SYSTEM_TEMPLATE' | 'USER_TEMPLATE' | 'AI_GENERATED',
  userId: string
) {
  const counterparty = await prisma.counterparty.create({
    data: {
      workspaceId: member.workspaceId,
      name: meta.counterpartyName,
      role: meta.counterpartyRole,
      contactInfo: meta.counterpartyContact ?? null,
    },
  })

  const contract = await prisma.contract.create({
    data: {
      workspaceId: member.workspaceId,
      title: meta.title,
      category: meta.category,
      counterpartyId: counterparty.id,
      renewalType: meta.renewalType,
      effectiveDate: new Date(meta.effectiveDate),
      endDate: meta.endDate ? new Date(meta.endDate) : null,
      termLengthMonths: meta.termLengthMonths ?? null,
      noticePeriodDays: meta.noticePeriodDays ?? 30,
      contractValueKobo: meta.contractValueKobo ?? null,
      ownerId: member.id,
      startingPoint,
      statusEvents: { create: { toStatus: 'DRAFT', triggeredBy: 'user', triggeredByUserId: userId } },
    },
  })
  return contract
}

export async function createContractFromTemplate(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const meta = parseMetaFromForm(formData)
  if (!meta) return { error: 'Please fill in all required fields.' }

  let contractId: string
  try {
    const contract = await createContractRecord(member, meta, 'SYSTEM_TEMPLATE', user.id)
    const templateSections = await getSectionsFromTemplate(meta.category)
    await saveSections(contract.id, templateSections)

    const needsApproval = await requiresLegalApproval(member.workspaceId, meta.category)
    if (!needsApproval) {
      await autoApprove(contract.id)
    }

    contractId = contract.id
  } catch (e) {
    console.error('[createContractFromTemplate]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}/edit`)
}

export async function createContractUserUpload(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const meta = parseMetaFromForm(formData)
  if (!meta) return { error: 'Please fill in all required fields.' }

  let contractId: string
  try {
    const contract = await createContractRecord(member, meta, 'USER_TEMPLATE', user.id)
    contractId = contract.id
  } catch (e) {
    console.error('[createContractUserUpload]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}/edit`)
}

export async function createContractAiDraft(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const meta = parseMetaFromForm(formData)
  if (!meta) return { error: 'Please fill in all required fields.' }

  let contractId: string
  try {
    const contract = await createContractRecord(member, meta, 'AI_GENERATED', user.id)
    contractId = contract.id
  } catch (e) {
    console.error('[createContractAiDraft]', e)
    return { error: 'Failed to create contract. Please try again.' }
  }

  redirect(`/contracts/${contractId}/questionnaire`)
}

export async function generateAiSections(
  contractId: string,
  questionnaire: AiQuestionnaire
): Promise<{ error: string } | { sections: SectionInput[] }> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  const contract = await prisma.contract.findUnique({ where: { id: contractId } })
  if (!contract || contract.workspaceId !== member.workspaceId) return { error: 'Contract not found.' }

  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to edit this contract.' }
  }

  try {
    const sections = await generateContractSections(questionnaire, contract.category)
    await saveSections(contractId, sections)
    return { sections }
  } catch (e) {
    console.error('[generateAiSections]', e)
    return { error: 'AI generation failed. Please try again.' }
  }
}

export async function saveDraftSections(contractId: string, formData: FormData): Promise<void> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return
  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return
  }
  const raw = formData.get('sections') as string
  const sections: SectionInput[] = JSON.parse(raw)
  await saveSections(contractId, sections)
}

export async function improveSectionAction(
  contractId: string,
  sectionName: string,
  sectionContent: string,
  contractContext: string
): Promise<{ error: string } | { content: string }> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }
  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to edit this contract.' }
  }
  try {
    const improved = await improveSection(sectionName, sectionContent, contractContext)
    return { content: improved }
  } catch (e) {
    console.error('[improveSectionAction]', e)
    return { error: 'AI improve failed. Please try again.' }
  }
}

export async function submitContractForReview(
  contractId: string,
  approverId: string
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to update this contract.' }
  }

  try {
    await submitForLegalReview(contractId, approverId)
  } catch (e) {
    console.error('[submitContractForReview]', e)
    return { error: 'Failed to submit for review.' }
  }
  return null
}

export async function requestOverrideAction(
  contractId: string,
  reason: string
): Promise<ActionState> {
  const { user, member } = await getAuthMember()
  if (!user || !member) return { error: 'Not authenticated.' }

  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to update this contract.' }
  }

  try {
    await requestOverrideFn(contractId, member.id, reason)
  } catch (e) {
    console.error('[requestOverrideAction]', e)
    return { error: 'Failed to submit override request.' }
  }
  return null
}
