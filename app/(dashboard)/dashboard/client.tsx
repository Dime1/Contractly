'use client'

import { useRouter } from 'next/navigation'
import { Dashboard } from '@/components/dashboard'
import type { DashboardData } from '@/lib/contracts/dashboard-queries'

export function DashboardClient({ data }: { data: DashboardData }) {
  const router = useRouter()
  return (
    <Dashboard
      data={data}
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNavigate={(view) => router.push(`/${view}`)}
    />
  )
}
