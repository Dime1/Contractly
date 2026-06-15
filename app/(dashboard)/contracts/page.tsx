'use client'

import { useRouter } from 'next/navigation'
import { ContractRepository } from '@/components/contract-repository'

export default function ContractsPage() {
  const router = useRouter()

  return (
    <ContractRepository
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNewContract={() => router.push('/contracts/new')}
    />
  )
}
