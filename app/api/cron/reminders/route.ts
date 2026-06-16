import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { prisma } from '@/lib/db/client'
import { getRemindersToSend } from '@/lib/lifecycle/reminder-scheduler'
import { getReminderInfo } from '@/lib/lifecycle/reminders'
import { sendReminderEmail } from '@/lib/email/resend'
import type { ReminderType } from '@prisma/client'

export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization')
  if (!auth || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let today = new Date()
  if (process.env.NODE_ENV !== 'production') {
    const todayParam = req.nextUrl.searchParams.get('today')
    if (todayParam) {
      const parsed = new Date(todayParam)
      if (!isNaN(parsed.getTime())) today = parsed
    }
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const contracts = await prisma.contract.findMany({
    where: { status: 'ACTIVE', endDate: { not: null } },
    include: {
      counterparty: { select: { name: true } },
      owner: { select: { userId: true } },
      reminders: { select: { reminderType: true } },
    },
  })

  let sent = 0
  let errors = 0

  for (const contract of contracts) {
    const contractForReminder = {
      status: contract.status,
      endDate: contract.endDate!.toISOString(),
      noticePeriodDays: contract.noticePeriodDays,
    }
    const alreadySent = new Set<ReminderType>(contract.reminders.map(r => r.reminderType))
    const toSend = getRemindersToSend(contractForReminder, alreadySent, today)
    if (toSend.length === 0) continue

    const { data: userData } = await supabaseAdmin.auth.admin.getUserById(contract.owner.userId)
    if (!userData?.user?.email) continue

    const info = getReminderInfo(contractForReminder, today)
    if (!info) continue

    const contractUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/contracts/${contract.id}`

    for (const reminderType of toSend) {
      let emailSent = false
      try {
        await sendReminderEmail({
          to: userData.user.email,
          contractTitle: contract.title,
          counterpartyName: contract.counterparty.name,
          daysUntilExpiry: info.daysUntilExpiry,
          reminderType,
          contractUrl,
        })
        emailSent = true
        sent++
      } catch (e) {
        console.error(`[cron/reminders] Email failed for contract ${contract.id}, type ${reminderType}:`, e)
        errors++
      }

      if (emailSent) {
        try {
          await prisma.reminder.create({ data: { contractId: contract.id, reminderType } })
        } catch (e) {
          console.error(`[cron/reminders] DB record failed for contract ${contract.id}, type ${reminderType}:`, e)
        }
      }
    }
  }

  return NextResponse.json({ ok: true, sent, errors })
}
