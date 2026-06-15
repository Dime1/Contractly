import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractsByWorkspace } from '@/lib/db/contracts'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING_SIGNATURE: 'Pending Signature',
  ACTIVE: 'Active',
  INACTIVE_EXPIRED: 'Inactive – Expired',
  INACTIVE_TERMINATED: 'Inactive – Terminated',
  INACTIVE_SUPERSEDED: 'Inactive – Superseded',
  ARCHIVED: 'Archived',
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  PENDING_SIGNATURE: 'bg-yellow-100 text-yellow-700',
  ACTIVE: 'bg-green-100 text-green-700',
  INACTIVE_EXPIRED: 'bg-red-100 text-red-600',
  INACTIVE_TERMINATED: 'bg-red-100 text-red-600',
  INACTIVE_SUPERSEDED: 'bg-gray-100 text-gray-500',
  ARCHIVED: 'bg-gray-100 text-gray-500',
}

export default async function ContractsPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) redirect('/login')

  const contracts = await getContractsByWorkspace(member.workspaceId)

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Contracts</h1>
        <Link
          href="/contracts/new"
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg px-4 py-2"
        >
          + New Contract
        </Link>
      </div>

      {contracts.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-gray-300 rounded-xl">
          <p className="text-gray-500 mb-4">No contracts yet.</p>
          <Link
            href="/contracts/new"
            className="text-blue-600 hover:underline text-sm"
          >
            Create your first contract
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
          {contracts.map((contract) => (
            <Link
              key={contract.id}
              href={`/contracts/${contract.id}`}
              className="flex items-center justify-between px-6 py-4 hover:bg-gray-50"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">{contract.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{contract.counterparty.name}</p>
              </div>
              <span
                className={`text-xs font-medium px-2 py-1 rounded-full ${
                  STATUS_COLORS[contract.status] ?? 'bg-gray-100 text-gray-600'
                }`}
              >
                {STATUS_LABELS[contract.status] ?? contract.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
