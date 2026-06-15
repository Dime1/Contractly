'use client'

import { useRouter } from 'next/navigation'
import { Dashboard } from '@/components/dashboard'

export default function DashboardPage() {
  const router = useRouter()

  return (
    <Dashboard
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNavigate={(view) => router.push(`/${view}`)}
    />
  )
}
