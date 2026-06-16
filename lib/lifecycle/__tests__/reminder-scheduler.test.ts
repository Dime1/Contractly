import { getRemindersToSend } from '../reminder-scheduler'
import type { ReminderType } from '@prisma/client'

const noneAlreadySent = new Set<ReminderType>()
// Fixed today so tests never depend on the system clock
const today = new Date('2026-01-01T12:00:00Z')

describe('getRemindersToSend', () => {
  it('returns [] for non-ACTIVE contract', () => {
    const result = getRemindersToSend(
      { status: 'DRAFT', endDate: '2026-02-01', noticePeriodDays: 30 },
      noneAlreadySent,
      today
    )
    expect(result).toEqual([])
  })

  it('returns [] for ACTIVE contract with no endDate', () => {
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: null, noticePeriodDays: 30 },
      noneAlreadySent,
      today
    )
    expect(result).toEqual([])
  })

  it('returns [] when more than 60 days away', () => {
    // Jan 1 to Apr 1 = 90 days
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-04-01', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toEqual([])
  })

  it('includes DAYS_60 but not DAYS_30 when 55 days away', () => {
    // Jan 1 to Feb 25 = 55 days; 0-day notice so no NOTICE_PERIOD
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-02-25', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('DAYS_60')
    expect(result).not.toContain('DAYS_30')
  })

  it('includes DAYS_30 but not DAYS_7 when 25 days away', () => {
    // Jan 1 to Jan 26 = 25 days; 0-day notice
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-26', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('DAYS_60')
    expect(result).toContain('DAYS_30')
    expect(result).not.toContain('DAYS_7')
  })

  it('includes DAYS_7 when 5 days away', () => {
    // Jan 1 to Jan 6 = 5 days; 0-day notice
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-06', noticePeriodDays: 0 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('DAYS_60')
    expect(result).toContain('DAYS_30')
    expect(result).toContain('DAYS_7')
  })

  it('excludes already-sent types', () => {
    // 25 days away; DAYS_60 already sent
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-26', noticePeriodDays: 0 },
      new Set<ReminderType>(['DAYS_60']),
      today
    )
    expect(result).not.toContain('DAYS_60')
    expect(result).toContain('DAYS_30')
  })

  it('returns [] when all applicable types already sent', () => {
    // 25 days away with 0-day notice: only DAYS_60 and DAYS_30 apply
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-01-26', noticePeriodDays: 0 },
      new Set<ReminderType>(['DAYS_60', 'DAYS_30']),
      today
    )
    expect(result).toEqual([])
  })

  it('includes NOTICE_PERIOD when notice deadline is within 7 days', () => {
    // endDate = Feb 1 (31 days away), noticePeriodDays = 30
    // lastDayToAct = Feb 1 - 30 days = Jan 2 (1 day away) → noticePeriodDueSoon = true
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-02-01', noticePeriodDays: 30 },
      noneAlreadySent,
      today
    )
    expect(result).toContain('NOTICE_PERIOD')
  })

  it('excludes NOTICE_PERIOD when already sent', () => {
    const result = getRemindersToSend(
      { status: 'ACTIVE', endDate: '2026-02-01', noticePeriodDays: 30 },
      new Set<ReminderType>(['NOTICE_PERIOD']),
      today
    )
    expect(result).not.toContain('NOTICE_PERIOD')
  })
})
