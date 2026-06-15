import { notFound } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getContractById } from '@/lib/contracts/queries'
import { ContractDetail } from '@/components/contract-detail'

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({
    where: { userId: user.id },
  })
  if (!member) notFound()

  const contract = await getContractById(id, member.workspaceId)
  if (!contract) notFound()

  return <ContractDetail contract={contract} />
}
