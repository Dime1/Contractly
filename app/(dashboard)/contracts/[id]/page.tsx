'use client'

import { useRouter, useParams } from 'next/navigation'
import { ContractDetail } from '@/components/contract-detail'

export default function ContractDetailPage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()

  return (
    <ContractDetail
      contractId={id}
      onBack={() => router.push('/contracts')}
      onNavigate={(view) => router.push(`/${view}`)}
    />
  )
}
