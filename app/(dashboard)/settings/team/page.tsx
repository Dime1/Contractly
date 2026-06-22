import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getPendingInvitations } from '@/lib/workspace/invitations'

export default async function TeamSettingsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: member.workspaceId },
    orderBy: { createdAt: 'asc' },
  })

  const pendingInvitations = await getPendingInvitations(member.workspaceId)

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const membersWithEmail = await Promise.all(
    members.map(async (m) => {
      const { data } = await supabaseAdmin.auth.admin.getUserById(m.userId)
      return { ...m, email: data?.user?.email ?? m.userId }
    })
  )

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-gray-900 mb-1">Team</h1>
        <p className="text-sm text-gray-500">Manage workspace members and pending invitations.</p>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Members</h2>
        <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
          {membersWithEmail.map(m => (
            <div key={m.id} className="flex items-center justify-between px-5 py-4">
              <div>
                <p className="text-sm text-gray-900">{m.email}</p>
                <p className="text-xs text-gray-400 mt-0.5 capitalize">
                  {m.role}{m.canApproveLegal ? ' · Legal Approver' : ''}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Pending Invitations</h2>
        {pendingInvitations.length === 0 ? (
          <p className="text-xs text-gray-400">No pending invitations.</p>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
            {pendingInvitations.map(inv => (
              <div key={inv.id} className="flex items-center justify-between px-5 py-4">
                <div>
                  <p className="text-sm text-gray-900">{inv.email}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Expires {new Date(inv.expiresAt).toLocaleDateString('en-NG')}
                  </p>
                </div>
                <span className="text-xs text-amber-600 bg-amber-50 border border-amber-100 px-2 py-1 rounded-full">
                  Pending
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
