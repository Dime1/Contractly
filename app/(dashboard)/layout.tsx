import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { Sidebar } from '@/components/sidebar'
import { Header } from '@/components/header'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  let member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
    include: { workspace: true },
  })

  if (!member) {
    const workspace = await prisma.workspace.create({
      data: {
        name: `${user.email}'s workspace`,
        members: { create: { userId: user.id, role: 'member' } },
      },
      include: { members: { include: { workspace: true } } },
    })
    member = workspace.members[0]
  }

  const workspaceName = member.workspace.name
  const workspaceInitial = workspaceName.charAt(0).toUpperCase()
  const userName = user.email?.split('@')[0] ?? 'User'
  const userInitials = userName.slice(0, 2).toUpperCase()

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar
        workspaceName={workspaceName}
        workspaceInitial={workspaceInitial}
        userName={userName}
        userInitials={userInitials}
        userEmail={user.email ?? ''}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          workspaceName={workspaceName}
          workspaceInitial={workspaceInitial}
        />
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
