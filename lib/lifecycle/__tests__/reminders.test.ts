import { getReminderInfo } from '../reminders'
import type { ContractForReminder } from '../reminders'

const MS_PER_DAY = 1000 * 60 * 60 * 24

function daysFromNow(days: number, base: Date): Date {
  return new Date(base.getTime() + days * MS_PER_DAY)
}

const TODAY = new Date('2026-06-16T12:00:00.000Z')

const base: ContractForReminder = {
  status: 'ACTIVE',
  endDate: daysFromNow(60, TODAY).toISOString(),
  noticePeriodDays: 30,
}

describe('getReminderInfo — null cases', () => {
  it('returns null for non-ACTIVE status', () => {
    expect(getReminderInfo({ ...base, status: 'DRAFT' }, TODAY)).toBeNull()
    expect(getReminderInfo({ ...base, status: 'PENDING_SIGNATURE' }, TODAY)).toBeNull()
    expect(getReminderInfo({ ...base, status: 'INACTIVE_TERMINATED' }, TODAY)).toBeNull()
    expect(getReminderInfo({ ...base, status: 'ARCHIVED' }, TODAY)).toBeNull()
  })

  it('returns null when endDate is null', () => {
    expect(getReminderInfo({ ...base, endDate: null }, TODAY)).toBeNull()
  })
})

describe('getReminderInfo — daysUntilExpiry', () => {
  it('computes correct days until expiry', () => {
    const result = getReminderInfo({ ...base, endDate: daysFromNow(45, TODAY).toISOString() }, TODAY)
    expect(result?.daysUntilExpiry).toBe(45)
  })

  it('returns negative days when already expired', () => {
    const result = getReminderInfo({ ...base, endDate: daysFromNow(-5, TODAY).toISOString() }, TODAY)
    expect(result?.daysUntilExpiry).toBe(-5)
    expect(result?.urgency).toBe('red')
  })
})

describe('getReminderInfo — lastDayToAct', () => {
  it('computes lastDayToAct as endDate minus noticePeriodDays', () => {
    const endDate = daysFromNow(60, TODAY)
    const result = getReminderInfo({ ...base, endDate: endDate.toISOString(), noticePeriodDays: 30 }, TODAY)
    const expected = new Date(endDate.getTime() - 30 * MS_PER_DAY)
    expect(result?.lastDayToAct.toDateString()).toBe(expected.toDateString())
  })

  it('when noticePeriodDays is 0, lastDayToAct equals endDate', () => {
    const endDate = daysFromNow(60, TODAY)
    const result = getReminderInfo({ ...base, endDate: endDate.toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(result?.lastDayToAct.toDateString()).toBe(endDate.toDateString())
    expect(result?.daysUntilLastDayToAct).toBe(result?.daysUntilExpiry)
  })
})

describe('getReminderInfo — threshold boundaries', () => {
  it('exactly 60 days: isWithin60Days=true, urgency=yellow', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin60Days).toBe(true)
    expect(r?.urgency).toBe('yellow')
  })

  it('61 days: isWithin60Days=false, urgency=null', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(61, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin60Days).toBe(false)
    expect(r?.urgency).toBeNull()
  })

  it('exactly 30 days: isWithin30Days=true, urgency=amber', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(30, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin30Days).toBe(true)
    expect(r?.urgency).toBe('amber')
  })

  it('31 days: isWithin30Days=false, urgency=yellow', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(31, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin30Days).toBe(false)
    expect(r?.urgency).toBe('yellow')
  })

  it('exactly 7 days: isWithin7Days=true, urgency=red', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(7, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin7Days).toBe(true)
    expect(r?.urgency).toBe('red')
  })

  it('8 days: isWithin7Days=false, urgency=amber', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(8, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.isWithin7Days).toBe(false)
    expect(r?.urgency).toBe('amber')
  })

  it('0 days (expires today): isWithin7Days=true, urgency=red', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(0, TODAY).toISOString(), noticePeriodDays: 0 }, TODAY)
    expect(r?.daysUntilExpiry).toBe(0)
    expect(r?.isWithin7Days).toBe(true)
    expect(r?.urgency).toBe('red')
  })
})

describe('getReminderInfo — notice period deadline', () => {
  it('notice period deadline within 7 days triggers noticePeriodDueSoon=true and urgency=red', () => {
    // endDate = 60 days out, noticePeriod = 55 days → lastDayToAct = 5 days out
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 55 }, TODAY)
    expect(r?.daysUntilLastDayToAct).toBe(5)
    expect(r?.noticePeriodDueSoon).toBe(true)
    expect(r?.urgency).toBe('red')
  })

  it('notice period deadline exactly 7 days out: noticePeriodDueSoon=true', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 53 }, TODAY)
    expect(r?.daysUntilLastDayToAct).toBe(7)
    expect(r?.noticePeriodDueSoon).toBe(true)
    expect(r?.urgency).toBe('red')
  })

  it('notice period deadline 8 days out: noticePeriodDueSoon=false', () => {
    const r = getReminderInfo({ ...base, endDate: daysFromNow(60, TODAY).toISOString(), noticePeriodDays: 52 }, TODAY)
    expect(r?.daysUntilLastDayToAct).toBe(8)
    expect(r?.noticePeriodDueSoon).toBe(false)
    expect(r?.urgency).toBe('yellow')
  })
})
