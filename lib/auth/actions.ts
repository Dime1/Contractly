'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

type ActionState = { error: string } | null

export async function logIn(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { createSupabaseServerClient } = await import('./session')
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

  const { createSupabaseServerClient } = await import('./session')
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signUp({ email, password })

  if (error) return { error: error.message }
  if (!data.user) return { error: 'Signup failed — please try again.' }

  const { prisma } = await import('@/lib/db/client')
  await prisma.workspace.create({
    data: {
      name: `${email}'s workspace`,
      members: {
        create: { userId: data.user.id, role: 'member' },
      },
    },
  })

  redirect('/dashboard')
}

export async function logOut(): Promise<never> {
  const { createSupabaseServerClient } = await import('./session')
  const supabase = await createSupabaseServerClient()
  await supabase.auth.signOut()
  redirect('/login')
}
