'use client'

import { useState, useActionState } from 'react'
import { inviteMemberAction } from '@/lib/team/actions'
import type { MemberRole, ContractCategory } from '@prisma/client'

const ROLES: MemberRole[] = ['ADMIN', 'MANAGER', 'MEMBER', 'VIEWER']
const CATEGORIES: ContractCategory[] = [
  'VENDOR_SUPPLIER', 'CLIENT_CUSTOMER', 'DISTRIBUTION_RESELLER',
  'LOAN_FINANCING', 'EMPLOYMENT', 'CONTRACTOR_FREELANCER', 'NDA',
  'TERMINATION_SETTLEMENT', 'LEASE_TENANCY', 'PARTNERSHIP_JV',
  'SHAREHOLDER_GOVERNANCE', 'OTHER',
]

type Props = { actorRole: MemberRole; actorCategoryScope: ContractCategory | null }

async function formAction(
  _prev: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const email = formData.get('email') as string
  const role = formData.get('role') as MemberRole
  const categoryScope = (formData.get('categoryScope') as ContractCategory | '') || null
  return inviteMemberAction(email, role, categoryScope)
}

export function TeamInviteForm({ actorRole, actorCategoryScope }: Props) {
  const [state, action, pending] = useActionState(formAction, null)
  const [selectedRole, setSelectedRole] = useState<MemberRole>('MEMBER')

  const allowedRoles = actorRole === 'ADMIN'
    ? ROLES
    : ROLES.filter(r => r === 'MEMBER' || r === 'VIEWER')

  const needsCategory = selectedRole === 'MANAGER' || selectedRole === 'VIEWER'

  return (
    <form action={action} className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-700">Invite Member</h3>
      {state?.error && (
        <p className="text-sm text-red-600">{state.error}</p>
      )}
      <div>
        <label className="block text-xs text-gray-500 mb-1">Email</label>
        <input
          name="email"
          type="email"
          required
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          placeholder="colleague@example.com"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500 mb-1">Role</label>
        <select
          name="role"
          defaultValue="MEMBER"
          onChange={e => setSelectedRole(e.target.value as MemberRole)}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
        >
          {allowedRoles.map(r => (
            <option key={r} value={r}>{r.charAt(0) + r.slice(1).toLowerCase()}</option>
          ))}
        </select>
      </div>
      {needsCategory && (
        <div>
          <label className="block text-xs text-gray-500 mb-1">Category</label>
          <select
            name="categoryScope"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            {(actorRole === 'ADMIN' ? CATEGORIES : (actorCategoryScope ? [actorCategoryScope] : [])).map(c => (
              <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full bg-gray-900 text-white text-sm rounded-lg px-4 py-2 hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? 'Sending…' : 'Send Invitation'}
      </button>
    </form>
  )
}
