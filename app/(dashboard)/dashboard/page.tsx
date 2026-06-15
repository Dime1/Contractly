import { createSupabaseServerClient } from '@/lib/auth/session'

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-2">Dashboard</h1>
      <p className="text-sm text-gray-500">
        Welcome{user?.email ? `, ${user.email}` : ''}. Your contract repository is
        empty — add your first contract to get started.
      </p>
    </div>
  )
}
