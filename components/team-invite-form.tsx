'use client'

import { useState, useActionState } from 'react'
import { Mail, CheckCircle } from 'lucide-react'
import { inviteMemberAction } from '@/lib/team/actions'
import type { MemberRole, ContractCategory } from '@prisma/client'

const ROLES: MemberRole[] = ['ADMIN', 'MANAGER', 'MEMBER', 'VIEWER']

const ROLE_DESCRIPTIONS: Record<MemberRole, string> = {
  ADMIN:   'Full access — members, settings, and all contracts',
  MANAGER: 'Can create and manage contracts within an assigned category',
  MEMBER:  'Can view and contribute to contracts in their category',
  VIEWER:  'Read-only access to contracts in assigned category',
}

const CATEGORIES: ContractCategory[] = [
  'VENDOR_SUPPLIER', 'CLIENT_CUSTOMER', 'DISTRIBUTION_RESELLER',
  'LOAN_FINANCING', 'EMPLOYMENT', 'CONTRACTOR_FREELANCER', 'NDA',
  'TERMINATION_SETTLEMENT', 'LEASE_TENANCY', 'PARTNERSHIP_JV',
  'SHAREHOLDER_GOVERNANCE', 'OTHER',
]

function formatCategory(c: string) {
  return c.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase())
}

type Props = { actorRole: MemberRole; actorCategoryScope: ContractCategory | null }

type ActionState = { error: string } | { success: true } | null

async function formAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get('email') as string
  const role = formData.get('role') as MemberRole
  const categoryScope = (formData.get('categoryScope') as ContractCategory | '') || null
  const result = await inviteMemberAction(email, role, categoryScope)
  if (result?.error) return result
  return { success: true }
}

export function TeamInviteForm({ actorRole, actorCategoryScope }: Props) {
  const [state, action, pending] = useActionState(formAction, null)
  const [selectedRole, setSelectedRole] = useState<MemberRole>('MEMBER')
  const [formKey, setFormKey] = useState(0)

  const allowedRoles = actorRole === 'ADMIN'
    ? ROLES
    : ROLES.filter(r => r === 'MEMBER' || r === 'VIEWER')

  const needsCategory = selectedRole === 'MANAGER' || selectedRole === 'VIEWER'

  const isSuccess = state && 'success' in state
  const isError = state && 'error' in state

  if (isSuccess) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="w-10 h-10 bg-emerald-50 rounded-full flex items-center justify-center">
          <CheckCircle className="w-5 h-5 text-emerald-600" />
        </div>
        <p className="text-sm font-medium text-gray-800">Invitation sent</p>
        <p className="text-xs text-gray-400">They'll receive an email with a link to join the workspace.</p>
        <button
          onClick={() => { setFormKey(k => k + 1); setSelectedRole('MEMBER') }}
          className="mt-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium"
        >
          Invite another member
        </button>
      </div>
    )
  }

  return (
    <form key={formKey} action={action} className="space-y-5">
      {isError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {state.error}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Email address
        </label>
        <input
          name="email"
          type="email"
          required
          placeholder="colleague@company.com"
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Role
        </label>
        <select
          name="role"
          defaultValue="MEMBER"
          onChange={e => setSelectedRole(e.target.value as MemberRole)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
        >
          {allowedRoles.map(r => (
            <option key={r} value={r}>
              {r.charAt(0) + r.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
        <p className="text-xs text-gray-400 mt-1.5">{ROLE_DESCRIPTIONS[selectedRole]}</p>
      </div>

      {needsCategory && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Category scope
          </label>
          <select
            name="categoryScope"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          >
            {(actorRole === 'ADMIN' ? CATEGORIES : (actorCategoryScope ? [actorCategoryScope] : [])).map(c => (
              <option key={c} value={c}>{formatCategory(c)}</option>
            ))}
          </select>
          <p className="text-xs text-gray-400 mt-1.5">
            This member will only see contracts in the selected category.
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex items-center justify-center gap-2 w-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg px-4 py-2.5 disabled:opacity-50 transition-colors"
      >
        <Mail className="w-4 h-4" />
        {pending ? 'Sending…' : 'Send Invitation'}
      </button>
    </form>
  )
}
