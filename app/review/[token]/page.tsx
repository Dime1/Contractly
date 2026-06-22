import { validateReviewToken } from '@/lib/legal/review-tokens'
import { prisma } from '@/lib/db/client'
import { getSections } from '@/lib/contracts/sections'
import ApproveButton from './approve-button'

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const validation = await validateReviewToken(token)

  if (!validation.valid) {
    const messages = {
      not_found: 'This review link is invalid or does not exist.',
      expired: 'This review link has expired. Please ask the sender to generate a new one.',
      used: 'This contract has already been reviewed via this link.',
      revoked: 'This review link has been revoked by the sender.',
    }
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-sm font-semibold text-gray-900 mb-4">Contractly</p>
          <p className="text-gray-500 text-sm">{messages[validation.reason] ?? 'This review link is not available.'}</p>
        </div>
      </div>
    )
  }

  const { token: tokenRecord } = validation
  const contract = await prisma.contract.findUnique({
    where: { id: tokenRecord.contractId },
    include: { counterparty: { select: { name: true } } },
  })

  if (!contract) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-gray-500 text-sm">Contract not found.</p>
        </div>
      </div>
    )
  }

  const sections = await getSections(contract.id)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <p className="text-sm font-semibold text-gray-900">Contractly</p>
        <p className="text-xs text-gray-400 mt-0.5">External Contract Review</p>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h1 className="text-xl font-semibold text-gray-900">{contract.title}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {contract.category.replace(/_/g, ' ')}{contract.counterparty ? ` · ${contract.counterparty.name}` : ''}
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <p className="text-xs text-amber-700">
            This document is provided for review purposes. Contractly system templates are not formally lawyer-validated.
          </p>
        </div>

        <div className="space-y-4">
          {sections.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
              <p className="text-gray-400 text-sm">No sections have been added to this contract yet.</p>
            </div>
          ) : (
            sections.map((s) => (
              <div key={s.id} className="bg-white border border-gray-200 rounded-xl p-6">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{s.name}</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{s.content}</p>
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Your Review</h2>
          <ApproveButton token={token} />
        </div>
      </main>
    </div>
  )
}
