import { getReminderInfo, type ContractForReminder } from './reminders'
import type { ReminderType } from '@prisma/client'

export function getRemindersToSend(
  contract: ContractForReminder,
  alreadySent: Set<ReminderType>,
  today: Date
): ReminderType[] {
  const info = getReminderInfo(contract, today)
  if (!info) return []

  const toSend: ReminderType[] = []
  if (info.isWithin60Days && !alreadySent.has('DAYS_60')) toSend.push('DAYS_60')
  if (info.isWithin30Days && !alreadySent.has('DAYS_30')) toSend.push('DAYS_30')
  if (info.isWithin7Days && !alreadySent.has('DAYS_7')) toSend.push('DAYS_7')
  if (info.noticePeriodDueSoon && !alreadySent.has('NOTICE_PERIOD')) toSend.push('NOTICE_PERIOD')

  return toSend
}
