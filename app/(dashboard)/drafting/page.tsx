import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Sparkles, FileText, Plus } from 'lucide-react'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import type { LegalApprovalStatus } from '@prisma/client'

const STATUS_META: Record<LegalApprovalStatus, { label: string; className: string }> = {
  NOT_REQUIRED: { label: 'Ready to send',  className: 'bg-gray-100 text-gray-600 border border-gray-200' },
  PENDING:      { label: 'Pending review', className: 'bg-amber-100 text-amber-700 border border-amber-200' },
  APPROVED:     { label: 'Approved',       className: 'bg-emerald-100 text-emerald-700 border border-emerald-200' },
}

function formatDate(d: Date) {
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffDays = Math.floor(diffMs / 86400000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: diffDays > 365 ? 'numeric' : undefined })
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
    <div className="max-w-3xl space-y-8">

      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-5 h-5 text-indigo-500" />
            <h1 className="text-xl font-semibold text-gray-900">AI Drafting</h1>
          </div>
          <p className="text-sm text-gray-500">
            Draft contracts with AI-guided clause assembly. Each draft is private until you send for signature.
          </p>
        </div>

        <Link
          href="/contracts/new"
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl px-4 py-2.5 transition-colors shadow-sm flex-shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Contract
        </Link>
      </div>

      {/* Contract list */}
      {contracts.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-200 rounded-2xl px-8 py-16 flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center mb-1">
            <Sparkles className="w-6 h-6 text-indigo-500" />
          </div>
          <p className="text-sm font-medium text-gray-700">No draft contracts yet</p>
          <p className="text-xs text-gray-400 max-w-xs">
            Start a new contract and AI will help you assemble the right clauses for your agreement type.
          </p>
          <Link
            href="/contracts/new"
            className="mt-2 flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Create your first contract
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {contracts.map((c) => {
            const status = STATUS_META[c.legalApprovalStatus]
            const sectionCount = c.sections.length

            return (
              <Link
                key={c.id}
                href={`/contracts/${c.id}/edit`}
                className="group flex items-center gap-4 bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-sm rounded-2xl px-5 py-4 transition-all"
              >
                {/* Document icon */}
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-100 transition-colors">
                  <FileText className="w-5 h-5 text-indigo-500" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{c.title}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-500 truncate">{c.counterparty.name}</span>
                    <span className="text-gray-300">·</span>
                    <span className="inline-flex items-center text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-md">
                      {sectionCount} {sectionCount === 1 ? 'section' : 'sections'}
                    </span>
                    <span className="text-gray-300">·</span>
                    <span className="text-xs text-gray-400">{formatDate(c.updatedAt)}</span>
                  </div>
                </div>

                {/* Status badge */}
                <span className={`flex-shrink-0 text-xs font-medium px-2.5 py-0.5 rounded-full ${status.className}`}>
                  {status.label}
                </span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
