import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractById } from '@/lib/contracts/queries'
import { ContractDetail } from '@/components/contract-detail'
import ExternalReviewPanel from '@/components/external-review-panel'
import SignaturePanel from '@/components/signature-panel'
import { getContractReviewTokens } from '@/lib/legal/review-tokens'

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) notFound()

  const contract = await getContractById(id, member.workspaceId)
  if (!contract) notFound()

  const reviewTokens = await getContractReviewTokens(contract.id)

  return (
    <div className="space-y-6">
      <ContractDetail contract={contract} />
      <div className="max-w-sm">
        <ExternalReviewPanel contractId={contract.id} existingTokens={reviewTokens} />
        <SignaturePanel
          contractId={contract.id}
          contractStatus={contract.status}
          counterpartyEmail={contract.counterparty.contactInfo}
          signedFileUrl={contract.signedFileUrl}
          docusealSubmissionId={contract.docusealSubmissionId}
        />
      </div>
    </div>
  )
}
