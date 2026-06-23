import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractById } from '@/lib/contracts/queries'
import { canViewContract, canAddParticipant, canEditContract } from '@/lib/permissions'
import { ContractDetail } from '@/components/contract-detail'
import ExternalReviewPanel from '@/components/external-review-panel'
import SignaturePanel from '@/components/signature-panel'
import { ParticipantsPanel } from '@/components/participants-panel'
import { getContractReviewTokens } from '@/lib/legal/review-tokens'
import DeleteContractButton from '@/components/delete-contract-button'
import RenewContractButton from '@/components/renew-contract-button'

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) redirect('/login')

  const contract = await getContractById(id, member.workspaceId)
  if (!contract) redirect('/contracts')

  // Permission check: redirect silently if member cannot view this contract
  if (!canViewContract(member, contract, contract.participants)) {
    redirect('/contracts')
  }

  const canManage = canAddParticipant(member, contract)
  const canEdit = canEditContract(member, contract, contract.participants)
  const canDelete = member.role === 'ADMIN' || contract.ownerId === member.id
  const reviewTokens = await getContractReviewTokens(contract.id)

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Build participants list with emails for display
  const participantsWithEmail = await Promise.all(
    contract.participants.map(async p => {
      const participantMember = await prisma.workspaceMember.findFirst({ where: { id: p.memberId } })
      if (!participantMember) return { ...p, memberEmail: p.memberId }
      const { data } = await supabaseAdmin.auth.admin.getUserById(participantMember.userId)
      return { ...p, memberEmail: data?.user?.email ?? p.memberId }
    })
  )

  // Fetch available members for participant picker (only if canManage)
  let availableMembers: { id: string; email: string }[] = []
  if (canManage) {
    const allMembers = await prisma.workspaceMember.findMany({
      where: { workspaceId: member.workspaceId },
    })
    const participantMemberIds = new Set(contract.participants.map(p => p.memberId))
    const nonParticipants = allMembers.filter(m => !participantMemberIds.has(m.id) && m.id !== member.id)
    availableMembers = await Promise.all(
      nonParticipants.map(async m => {
        const { data } = await supabaseAdmin.auth.admin.getUserById(m.userId)
        return { id: m.id, email: data?.user?.email ?? m.userId }
      })
    )
  }

  return (
    <div className="space-y-6">
      {(canEdit || canDelete) && (
        <div className="flex justify-end gap-2">
          {canEdit && (
            <Link
              href={`/contracts/${contract.id}/edit-metadata`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Edit Details
            </Link>
          )}
          {canEdit && contract.status === 'ACTIVE' && (
            <RenewContractButton contractId={contract.id} />
          )}
          {canDelete && <DeleteContractButton contractId={contract.id} />}
        </div>
      )}
      <ContractDetail contract={contract} />
      <div className="max-w-sm space-y-4">
        <ExternalReviewPanel contractId={contract.id} existingTokens={reviewTokens} />
        <SignaturePanel
          contractId={contract.id}
          contractStatus={contract.status}
          counterpartyEmail={contract.counterparty.contactInfo}
          signedFileUrl={contract.signedFileUrl}
          docusealSubmissionId={contract.docusealSubmissionId}
        />
        <ParticipantsPanel
          contractId={contract.id}
          canManage={canManage}
          participants={participantsWithEmail}
          availableMembers={availableMembers}
        />
      </div>
    </div>
  )
}
