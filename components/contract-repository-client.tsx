'use client'

import { useRouter } from 'next/navigation'
import { ContractRepository } from '@/components/contract-repository'
import type { ContractListItem } from '@/lib/contracts/list-query'

interface Props {
  contracts: ContractListItem[]
}

export function ContractRepositoryClient({ contracts }: Props) {
  const router = useRouter()
  return (
    <ContractRepository
      contracts={contracts}
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNewContract={() => router.push('/contracts/new')}
    />
  )
}
