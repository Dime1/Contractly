import { prisma } from '@/lib/db/client'
import { getReminderInfo } from '@/lib/lifecycle/reminders'
import type { CalendarEvent } from '@/components/renewal-calendar'

export async function getCalendarEvents(workspaceId: string): Promise<CalendarEvent[]> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Fetch contracts that have an end date and are in relevant statuses
  const contracts = await prisma.contract.findMany({
    where: {
      workspaceId,
      endDate: { not: null },
      status: {
        in: [
          'ACTIVE',
          'INACTIVE_EXPIRED',
          'INACTIVE_TERMINATED',
          'INACTIVE_SUPERSEDED',
        ],
      },
    },
    include: {
      counterparty: { select: { name: true } },
    },
    orderBy: { endDate: 'asc' },
  })

  const events: CalendarEvent[] = []

  for (const c of contracts) {
    if (!c.endDate) continue

    const endDate = new Date(c.endDate)
    endDate.setHours(0, 0, 0, 0)
    const daysLeft = Math.round((endDate.getTime() - today.getTime()) / 86400000)
    const dateStr = endDate.toISOString().split('T')[0]

    // Derive display type from Prisma status + reminder logic
    let type: CalendarEvent['type']
    if (c.status === 'INACTIVE_EXPIRED' || c.status === 'INACTIVE_TERMINATED' || c.status === 'INACTIVE_SUPERSEDED') {
      // Treat superseded/terminated as "renewed" (contract lifecycle moved on)
      type = c.status === 'INACTIVE_EXPIRED' ? 'active' : 'renewed'
    } else {
      // ACTIVE: check if expiring soon (within 30 days)
      const reminder = getReminderInfo(
        {
          status: c.status,
          endDate: c.endDate.toISOString(),
          noticePeriodDays: c.noticePeriodDays,
        },
        today
      )
      type = reminder?.isWithin30Days ? 'expiring_soon' : 'active'
    }

    events.push({
      id: `contract-${c.id}`,
      contractName: c.title,
      counterparty: c.counterparty.name,
      date: dateStr,
      type,
      daysLeft: Math.max(0, daysLeft),
    })

    // Add a notice deadline event for ACTIVE contracts with a notice period
    if (c.noticePeriodDays > 0 && c.status === 'ACTIVE') {
      const noticeDate = new Date(endDate)
      noticeDate.setDate(noticeDate.getDate() - c.noticePeriodDays)
      if (noticeDate >= today) {
        const noticeDateStr = noticeDate.toISOString().split('T')[0]
        const noticeDaysLeft = Math.round((noticeDate.getTime() - today.getTime()) / 86400000)
        events.push({
          id: `notice-${c.id}`,
          contractName: c.title,
          counterparty: c.counterparty.name,
          date: noticeDateStr,
          type: 'notice',
          daysLeft: Math.max(0, noticeDaysLeft),
          isNoticeDeadline: true,
        })
      }
    }
  }

  return events
}
