'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from './session'
import { prisma } from '@/lib/db/client'

type ActionState = { error: string } | null

export async function logIn(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) return { error: error.message }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signUp(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signUp({ email, password })

  if (error) return { error: error.message }
  if (!data.user) return { error: 'Signup failed — please try again.' }

  try {
    await prisma.workspace.create({
      data: {
        name: `${email}'s workspace`,
        members: {
          create: { userId: data.user.id, role: 'member' },
        },
      },
    })
  } catch {
    return { error: 'Account created but workspace setup failed — please contact support.' }
  }

  redirect('/dashboard')
}

export async function logOut(): Promise<never> {
  const supabase = await createSupabaseServerClient()
  await supabase.auth.signOut()
  redirect('/login')
}
