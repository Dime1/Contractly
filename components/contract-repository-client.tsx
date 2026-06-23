'use client'

import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useCallback, useRef } from 'react'
import { ContractRepository } from '@/components/contract-repository'
import type { ContractListItem } from '@/lib/contracts/list-query'

interface Props {
  contracts: ContractListItem[]
  initialSearch: string
  initialStatus: string
  initialCategory: string
}

export function ContractRepositoryClient({ contracts, initialSearch, initialStatus, initialCategory }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const updateParam = useCallback((key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    router.push(`${pathname}?${params.toString()}`)
  }, [searchParams, pathname, router])

  const handleSearchChange = useCallback((value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      updateParam('q', value)
    }, 300)
  }, [updateParam])

  const handleStatusChange = useCallback((value: string) => {
    updateParam('status', value)
  }, [updateParam])

  const handleCategoryChange = useCallback((value: string) => {
    updateParam('category', value)
  }, [updateParam])

  const handleExport = useCallback(() => {
    const params = new URLSearchParams()
    const q = searchParams.get('q')
    const status = searchParams.get('status')
    const category = searchParams.get('category')
    if (q) params.set('q', q)
    if (status) params.set('status', status)
    if (category) params.set('category', category)
    const url = `/api/contracts/export${params.size > 0 ? '?' + params.toString() : ''}`
    window.location.href = url
  }, [searchParams])

  return (
    <ContractRepository
      contracts={contracts}
      onViewContract={(id) => router.push(`/contracts/${id}`)}
      onNewContract={() => router.push('/contracts/new')}
      onExport={handleExport}
      initialSearch={initialSearch}
      initialStatus={initialStatus}
      initialCategory={initialCategory}
      onSearchChange={handleSearchChange}
      onStatusChange={handleStatusChange}
      onCategoryChange={handleCategoryChange}
    />
  )
}
