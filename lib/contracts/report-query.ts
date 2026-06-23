import { prisma } from '@/lib/db/client'
import type { ContractCategory, ContractStatus } from '@prisma/client'

export type ReportData = {
  byStatus: { status: ContractStatus; count: number }[]
  byCategory: { category: ContractCategory; count: number }[]
  monthly: { month: string; created: number; expired: number }[]  // last 6 months
  totals: {
    active: number
    draft: number
    expiringSoon: number   // endDate within 30 days, status ACTIVE
    totalValueKobo: number // sum of contractValueKobo for ACTIVE contracts
  }
}

export async function getReportData(workspaceId: string): Promise<ReportData> {
  const [allContracts, activeContracts] = await Promise.all([
    prisma.contract.findMany({
      where: { workspaceId },
      select: { status: true, category: true, createdAt: true, endDate: true, contractValueKobo: true },
    }),
    prisma.contract.findMany({
      where: { workspaceId, status: 'ACTIVE' },
      select: { contractValueKobo: true, endDate: true },
    }),
  ])

  const today = new Date()
  const in30Days = new Date(today)
  in30Days.setDate(in30Days.getDate() + 30)

  // By status
  const statusMap = new Map<ContractStatus, number>()
  for (const c of allContracts) {
    statusMap.set(c.status, (statusMap.get(c.status) ?? 0) + 1)
  }
  const byStatus = Array.from(statusMap.entries()).map(([status, count]) => ({ status, count }))

  // By category
  const catMap = new Map<ContractCategory, number>()
  for (const c of allContracts) {
    catMap.set(c.category, (catMap.get(c.category) ?? 0) + 1)
  }
  const byCategory = Array.from(catMap.entries()).map(([category, count]) => ({ category, count }))

  // Monthly — last 6 months
  const monthly: ReportData['monthly'] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1)
    const y = d.getFullYear()
    const m = d.getMonth()
    const label = d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
    const created = allContracts.filter(c => {
      const cd = new Date(c.createdAt)
      return cd.getFullYear() === y && cd.getMonth() === m
    }).length
    const expired = allContracts.filter(c => {
      if (!c.endDate) return false
      const ed = new Date(c.endDate)
      return ed.getFullYear() === y && ed.getMonth() === m
    }).length
    monthly.push({ month: label, created, expired })
  }

  // Totals
  const active = allContracts.filter(c => c.status === 'ACTIVE').length
  const draft = allContracts.filter(c => c.status === 'DRAFT').length
  const expiringSoon = activeContracts.filter(
    c => c.endDate && new Date(c.endDate) <= in30Days && new Date(c.endDate) >= today
  ).length
  const totalValueKobo = activeContracts.reduce((sum, c) => sum + (c.contractValueKobo ?? 0), 0)

  return { byStatus, byCategory, monthly, totals: { active, draft, expiringSoon, totalValueKobo } }
}
