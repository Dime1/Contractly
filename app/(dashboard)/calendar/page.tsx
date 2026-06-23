import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getCalendarEvents } from '@/lib/contracts/calendar-query'
import { RenewalCalendar } from '@/components/renewal-calendar'

export default async function CalendarPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) redirect('/login')

  const events = await getCalendarEvents(member.workspaceId)
  return <RenewalCalendar events={events} />
}
