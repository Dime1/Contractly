import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import Link from 'next/link'
import LawyerApproveButton from './lawyer-approve-button'

async function getLawyerPageData() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member || !member.canApproveLegal) return null

  const pendingContracts = await prisma.contract.findMany({
    where: { workspaceId: member.workspaceId, legalApprovalStatus: 'PENDING', legalApproverId: member.id },
    include: {
      counterparty: { select: { name: true } },
      sections: { orderBy: { order: 'asc' } },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return { member, pendingContracts }
}

export default async function LawyerPage() {
  const data = await getLawyerPageData()
  if (!data) return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-4">Legal Review Queue</h1>
      <p className="text-sm text-gray-500">You do not have legal approver permissions. Contact your workspace admin.</p>
    </div>
  )

  const { pendingContracts } = data

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Legal Review Queue</h1>

      {pendingContracts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <p className="text-gray-500 text-sm">No contracts pending your review.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {pendingContracts.map((contract) => (
            <div key={contract.id} className="bg-white border border-gray-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-semibold text-gray-900">{contract.title}</h2>
                  <p className="text-sm text-gray-500">{contract.counterparty.name}</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/contracts/${contract.id}/edit`}
                    className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 text-gray-600 hover:text-gray-900">
                    Edit Sections
                  </Link>
                  <LawyerApproveButton contractId={contract.id} contractTitle={contract.title} />
                </div>
              </div>

              <div className="space-y-4">
                {contract.sections.map((s) => (
                  <div key={s.order} className="border-t border-gray-100 pt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{s.name}</p>
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{s.content}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
