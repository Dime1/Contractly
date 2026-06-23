import { notFound, redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { canEditContract } from '@/lib/permissions'
import EditMetadataForm from './edit-metadata-form'

export default async function EditMetadataPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) redirect('/login')

  const contract = await prisma.contract.findFirst({
    where: { id, workspaceId: member.workspaceId },
    include: { participants: { select: { memberId: true, accessLevel: true } } },
  })
  if (!contract) notFound()

  if (!canEditContract(member, contract, contract.participants)) {
    redirect(`/contracts/${id}`)
  }

  return <EditMetadataForm contract={contract} />
}
