import { validateInvitation } from '@/lib/workspace/invitations'
import { prisma } from '@/lib/db/client'
import AcceptInviteButton from './accept-invite-button'

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const validation = await validateInvitation(token)

  if (!validation.valid) {
    const messages = {
      not_found: 'This invitation link is invalid.',
      expired: 'This invitation has expired. Please ask the workspace owner to send a new one.',
      accepted: 'This invitation has already been accepted.',
    }
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-sm font-semibold text-gray-900 mb-4">Contractly</p>
          <p className="text-gray-500 text-sm">{messages[validation.reason] ?? 'This invitation is not available.'}</p>
        </div>
      </div>
    )
  }

  const { invitation } = validation
  const workspace = await prisma.workspace.findUnique({ where: { id: invitation.workspaceId } })
  const inviterMember = await prisma.workspaceMember.findUnique({
    where: { id: invitation.invitedById },
  })

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 p-8 space-y-6">
        <div className="text-center">
          <p className="text-sm font-semibold text-gray-900">Contractly</p>
        </div>

        <div className="text-center space-y-2">
          <h1 className="text-xl font-semibold text-gray-900">You&apos;ve been invited</h1>
          <p className="text-sm text-gray-500">
            Join <strong>{workspace?.name ?? 'a workspace'}</strong> as a Legal Reviewer.
          </p>
          {inviterMember && (
            <p className="text-xs text-gray-400">
              Invited by a team member
            </p>
          )}
        </div>

        <AcceptInviteButton token={token} email={invitation.email} />
      </div>
    </div>
  )
}
