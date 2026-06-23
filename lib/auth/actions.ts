'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from './session'
import { prisma } from '@/lib/db/client'
import { acceptInvitationAction } from '@/lib/workspace/invite-actions'

type ActionState = { error: string } | null

export async function logIn(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const inviteToken = formData.get('inviteToken') as string | null

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) return { error: error.message }

  if (inviteToken) {
    await acceptInvitationAction(inviteToken)
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signUp(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const inviteToken = formData.get('inviteToken') as string | null

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signUp({ email, password })

  if (error) return { error: error.message }
  if (!data.user) return { error: 'Signup failed — please try again.' }

  if (!inviteToken) {
    // Only auto-create a workspace when not joining via invitation
    try {
      await prisma.workspace.create({
        data: {
          name: `${email}'s workspace`,
          members: {
            create: { userId: data.user.id, role: 'MEMBER' },
          },
        },
      })
    } catch {
      return { error: 'Account created but workspace setup failed — please contact support.' }
    }
  } else {
    await acceptInvitationAction(inviteToken)
  }

  redirect('/dashboard')
}

export async function logOut(): Promise<never> {
  const supabase = await createSupabaseServerClient()
  await supabase.auth.signOut()
  redirect('/login')
}
