'use server'

import { acceptInvitation, validateInvitation } from './invitations'
import { createSupabaseServerClient } from '@/lib/auth/session'

export async function acceptInvitationAction(token: string): Promise<null | { error: string }> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const validation = await validateInvitation(token)
  if (!validation.valid) return { error: 'Invalid or expired invitation.' }

  const { invitation } = validation
  if (invitation.email !== user.email) return { error: 'This invitation was sent to a different email address.' }

  await acceptInvitation(invitation.id, invitation.workspaceId, user.id, invitation.canApproveLegal)
  return null
}
