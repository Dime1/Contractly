import { notFound, redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { getSections } from '@/lib/contracts/sections'
import SectionEditorClient from './section-editor-client'
import { canEditContract } from '@/lib/permissions'

export default async function SectionEditorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) notFound()

  const contract = await prisma.contract.findUnique({
    where: { id, workspaceId: member.workspaceId },
    select: { id: true, title: true, category: true, legalApprovalStatus: true, ownerId: true },
  })
  if (!contract) notFound()

  const participants = await prisma.contractParticipant.findMany({
    where: { contractId: id },
    select: { memberId: true, accessLevel: true },
  })

  if (!canEditContract(member, contract, participants)) {
    redirect('/contracts')
  }

  const sections = await getSections(id)

  return (
    <SectionEditorClient
      contractId={id}
      contractTitle={contract.title}
      initialSections={sections}
    />
  )
}
