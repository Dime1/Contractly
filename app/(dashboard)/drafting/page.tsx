import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { LegalApprovalStatus } from '@prisma/client'

const STATUS_LABELS: Record<LegalApprovalStatus, string> = {
  NOT_REQUIRED: 'Ready',
  PENDING: 'Pending Review',
  APPROVED: 'Approved',
}

const STATUS_COLORS: Record<LegalApprovalStatus, string> = {
  NOT_REQUIRED: 'bg-gray-100 text-gray-700',
  PENDING: 'bg-amber-100 text-amber-700',
  APPROVED: 'bg-green-100 text-green-700',
}

export default async function DraftingPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const contracts = await prisma.contract.findMany({
    where: { workspaceId: member.workspaceId, status: 'DRAFT' },
    include: { counterparty: { select: { name: true } }, sections: { select: { id: true } } },
    orderBy: { updatedAt: 'desc' },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">AI Drafting</h1>
        <Link href="/contracts/new"
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg px-4 py-2 text-sm">
          + New Contract
        </Link>
      </div>

      {contracts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center">
          <p className="text-gray-500 text-sm">No draft contracts yet.</p>
          <Link href="/contracts/new" className="mt-4 inline-block text-sm text-blue-600 hover:underline">
            Create your first contract →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {contracts.map((c) => (
            <Link key={c.id} href={`/contracts/${c.id}/edit`}
              className="block bg-white border border-gray-200 hover:border-blue-300 rounded-xl p-5 transition-colors">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{c.title}</p>
                  <p className="text-sm text-gray-500 mt-1">{c.counterparty.name} · {c.sections.length} sections</p>
                </div>
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_COLORS[c.legalApprovalStatus]}`}>
                  {STATUS_LABELS[c.legalApprovalStatus]}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
