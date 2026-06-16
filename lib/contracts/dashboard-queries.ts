import { prisma } from '@/lib/db/client'
import { getReminderInfo } from '@/lib/lifecycle/reminders'
import type { ContractStatus } from '@prisma/client'

type DisplayStatus =
  | 'draft' | 'pending_signature' | 'active'
  | 'expiring_soon' | 'expired' | 'terminated'
  | 'superseded' | 'archived'

export type ActionItem = {
  id: string
  contractId: string
  contractName: string
  counterparty: string
  urgency: 'red' | 'amber' | 'blue'
  urgencyLabel: string
  urgencyText: string
  dueText: string
  actionType: 'notice_period' | 'expiring' | 'pending_signature'
  status: DisplayStatus
}

export type RecentContract = {
  id: string
  title: string
  counterpartyName: string
  status: DisplayStatus
  endDate: string | null
  contractValueKobo: number | null
}

export type DashboardData = {
  statusCounts: {
    active: number
    inactive: number
    draft: number
    pendingSignature: number
  }
  expiringSoonCount: number
  totalActiveValueKobo: number
  actionItems: ActionItem[]
  recentContracts: RecentContract[]
}

function toDisplayStatus(status: ContractStatus): DisplayStatus {
  const map: Record<ContractStatus, DisplayStatus> = {
    DRAFT: 'draft',
    PENDING_SIGNATURE: 'pending_signature',
    ACTIVE: 'active',
    INACTIVE_EXPIRED: 'expired',
    INACTIVE_TERMINATED: 'terminated',
    INACTIVE_SUPERSEDED: 'superseded',
    ARCHIVED: 'archived',
  }
  return map[status]
}

const INACTIVE: ContractStatus[] = ['INACTIVE_EXPIRED', 'INACTIVE_TERMINATED', 'INACTIVE_SUPERSEDED']

export async function getDashboardData(
  workspaceId: string,
  today: Date = new Date()
): Promise<DashboardData> {
  const contracts = await prisma.contract.findMany({
    where: { workspaceId },
    include: {
      counterparty: { select: { name: true } },
      statusEvents: {
        where: { toStatus: 'PENDING_SIGNATURE' },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  const statusCounts = {
    active: contracts.filter(c => c.status === 'ACTIVE').length,
    inactive: contracts.filter(c => INACTIVE.includes(c.status)).length,
    draft: contracts.filter(c => c.status === 'DRAFT').length,
    pendingSignature: contracts.filter(c => c.status === 'PENDING_SIGNATURE').length,
  }

  const totalActiveValueKobo = contracts
    .filter(c => c.status === 'ACTIVE')
    .reduce((sum, c) => sum + (c.contractValueKobo ?? 0), 0)

  const actionItems: ActionItem[] = []
  let expiringSoonCount = 0

  for (const contract of contracts) {
    const reminder = getReminderInfo(
      {
        status: contract.status,
        endDate: contract.endDate?.toISOString() ?? null,
        noticePeriodDays: contract.noticePeriodDays,
      },
      today
    )

    if (reminder && reminder.urgency !== null) {
      expiringSoonCount++

      if (reminder.noticePeriodDueSoon && reminder.daysUntilLastDayToAct >= 0) {
        const d = reminder.daysUntilLastDayToAct
        actionItems.push({
          id: `${contract.id}-notice`,
          contractId: contract.id,
          contractName: contract.title,
          counterparty: contract.counterparty.name,
          urgency: 'red',
          urgencyLabel: `Notice Period — ${d} Day${d === 1 ? '' : 's'}`,
          urgencyText: `Notice deadline in ${d} day${d === 1 ? '' : 's'}`,
          dueText: `${d} day${d === 1 ? '' : 's'}`,
          actionType: 'notice_period',
          status: 'active',
        })
      }

      if (reminder.isWithin30Days && !reminder.noticePeriodDueSoon) {
        const d = reminder.daysUntilExpiry
        actionItems.push({
          id: `${contract.id}-expiring`,
          contractId: contract.id,
          contractName: contract.title,
          counterparty: contract.counterparty.name,
          urgency: reminder.isWithin7Days ? 'red' : 'amber',
          urgencyLabel: `Expiring in ${d} Day${d === 1 ? '' : 's'}`,
          urgencyText: 'No renewal action taken',
          dueText: `${d} day${d === 1 ? '' : 's'}`,
          actionType: 'expiring',
          status: 'active',
        })
      }
    }

    if (contract.status === 'PENDING_SIGNATURE' && contract.statusEvents.length > 0) {
      const enteredAt = contract.statusEvents[0].createdAt
      const daysPending = Math.floor((today.getTime() - enteredAt.getTime()) / (1000 * 60 * 60 * 24))
      if (daysPending > 7) {
        actionItems.push({
          id: `${contract.id}-pending`,
          contractId: contract.id,
          contractName: contract.title,
          counterparty: contract.counterparty.name,
          urgency: 'amber',
          urgencyLabel: `Pending Signature — ${daysPending} Days`,
          urgencyText: 'Awaiting counterparty signature',
          dueText: `${daysPending} days pending`,
          actionType: 'pending_signature',
          status: 'pending_signature',
        })
      }
    }
  }

  actionItems.sort((a, b) => (a.urgency === b.urgency ? 0 : a.urgency === 'red' ? -1 : 1))

  const recentContracts: RecentContract[] = contracts.slice(0, 5).map(c => ({
    id: c.id,
    title: c.title,
    counterpartyName: c.counterparty.name,
    status: toDisplayStatus(c.status),
    endDate: c.endDate?.toISOString() ?? null,
    contractValueKobo: c.contractValueKobo,
  }))

  return {
    statusCounts,
    expiringSoonCount,
    totalActiveValueKobo,
    actionItems,
    recentContracts,
  }
}
