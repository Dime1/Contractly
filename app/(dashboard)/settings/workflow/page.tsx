import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getWorkflowRules } from '@/lib/workflow/rules'
import type { ContractCategory } from '@prisma/client'
import WorkflowRuleRow from './workflow-rule-row'

const CATEGORIES: { value: ContractCategory; label: string }[] = [
  { value: 'VENDOR_SUPPLIER', label: 'Vendor / Supplier' },
  { value: 'CLIENT_CUSTOMER', label: 'Client / Customer' },
  { value: 'DISTRIBUTION_RESELLER', label: 'Distribution / Reseller' },
  { value: 'LOAN_FINANCING', label: 'Loan / Financing' },
  { value: 'EMPLOYMENT', label: 'Employment' },
  { value: 'CONTRACTOR_FREELANCER', label: 'Contractor / Freelancer' },
  { value: 'NDA', label: 'NDA' },
  { value: 'TERMINATION_SETTLEMENT', label: 'Termination / Settlement' },
  { value: 'LEASE_TENANCY', label: 'Lease / Tenancy' },
  { value: 'PARTNERSHIP_JV', label: 'Partnership / JV' },
  { value: 'SHAREHOLDER_GOVERNANCE', label: 'Shareholder / Governance' },
  { value: 'OTHER', label: 'Other' },
]

export default async function WorkflowSettingsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member || member.role !== 'admin') return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-4">Workflow Rules</h1>
      <p className="text-sm text-gray-500">Admin access required.</p>
    </div>
  )

  const rules = await getWorkflowRules(member.workspaceId)
  const rulesMap = new Map(rules.map(r => [r.category, r.requiresLegalApproval]))

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Workflow Rules</h1>
      <p className="text-sm text-gray-500 mb-6">
        Set which contract categories require legal approval before use.
      </p>

      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
        {CATEGORIES.map((cat) => (
          <WorkflowRuleRow
            key={cat.value}
            category={cat.value}
            label={cat.label}
            initialRequired={rulesMap.get(cat.value) ?? false}
            workspaceId={member.workspaceId}
          />
        ))}
      </div>
    </div>
  )
}
