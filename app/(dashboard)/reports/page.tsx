import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getReportData } from '@/lib/contracts/report-query'
import { Reports } from '@/components/reports'

export default async function ReportsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) redirect('/login')

  const data = await getReportData(member.workspaceId)
  return <Reports data={data} />
}
