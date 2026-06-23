'use server'

import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { assertCanEdit } from '@/lib/contracts/queries'
import { uploadContractFile } from '@/lib/storage/contract-files'

type ActionState = { error: string } | null

export async function attachContractFile(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const contractId = formData.get('contract_id')
  if (typeof contractId !== 'string' || !contractId) return { error: 'Contract ID required.' }
  const file = formData.get('contract_file') as File | null

  if (!file || file.size === 0) return { error: 'No file selected.' }
  if (file.size > 10 * 1024 * 1024) return { error: 'File must be under 10MB.' }
  const ALLOWED_TYPES = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ]
  if (!ALLOWED_TYPES.includes(file.type)) return { error: 'Only PDF or Word documents allowed.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Workspace not found.' }

  try {
    await assertCanEdit(user.id, contractId)
  } catch {
    return { error: 'You do not have permission to update this contract.' }
  }

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, workspaceId: member.workspaceId },
  })
  if (!contract) return { error: 'Contract not found.' }

  try {
    const fileUrl = await uploadContractFile(member.workspaceId, contractId, file)
    await prisma.contract.update({ where: { id: contractId }, data: { fileUrl } })
  } catch (e) {
    console.error('[attachContractFile]', e)
    return { error: 'Failed to upload file. Please try again.' }
  }

  return null
}
