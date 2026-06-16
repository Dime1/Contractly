import type { ContractStatus } from '@prisma/client'

export type ContractForReminder = {
  status: ContractStatus
  endDate: string | null
  noticePeriodDays: number
}

export type ReminderInfo = {
  daysUntilExpiry: number
  lastDayToAct: Date
  daysUntilLastDayToAct: number
  isWithin60Days: boolean
  isWithin30Days: boolean
  isWithin7Days: boolean
  noticePeriodDueSoon: boolean
  urgency: 'red' | 'amber' | 'yellow' | null
}

const MS_PER_DAY = 1000 * 60 * 60 * 24

export function getReminderInfo(
  contract: ContractForReminder,
  today: Date
): ReminderInfo | null {
  if (contract.status !== 'ACTIVE' || !contract.endDate) return null

  const endDate = new Date(contract.endDate)
  if (isNaN(endDate.getTime())) return null

  // ceil so a contract expiring tomorrow still shows as 1 day away when checked midday
  const daysUntilExpiry = Math.ceil((endDate.getTime() - today.getTime()) / MS_PER_DAY)

  const lastDayToAct = new Date(endDate.getTime() - contract.noticePeriodDays * MS_PER_DAY)
  const daysUntilLastDayToAct = Math.ceil((lastDayToAct.getTime() - today.getTime()) / MS_PER_DAY)

  const isWithin7Days = daysUntilExpiry <= 7
  const isWithin30Days = daysUntilExpiry <= 30
  const isWithin60Days = daysUntilExpiry <= 60
  const noticePeriodDueSoon = daysUntilLastDayToAct <= 7

  let urgency: 'red' | 'amber' | 'yellow' | null = null
  if (isWithin7Days || noticePeriodDueSoon) {
    urgency = 'red'
  } else if (isWithin30Days) {
    urgency = 'amber'
  } else if (isWithin60Days) {
    urgency = 'yellow'
  }

  return {
    daysUntilExpiry,
    lastDayToAct,
    daysUntilLastDayToAct,
    isWithin60Days,
    isWithin30Days,
    isWithin7Days,
    noticePeriodDueSoon,
    urgency,
  }
}
