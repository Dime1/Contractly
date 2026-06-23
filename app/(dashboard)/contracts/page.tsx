import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractListForMember } from '@/lib/contracts/list-query'
import { ContractRepositoryClient } from '@/components/contract-repository-client'

export default async function ContractsPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const contracts = await getContractListForMember(member.id, member.workspaceId)

  return <ContractRepositoryClient contracts={contracts} />
}
