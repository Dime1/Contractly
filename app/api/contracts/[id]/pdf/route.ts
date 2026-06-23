import { NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import React from 'react'
import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { ContractPdf } from '@/lib/pdf/contract-pdf'
import { canViewContract } from '@/lib/permissions'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new NextResponse('Unauthorized', { status: 401 })

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return new NextResponse('Forbidden', { status: 403 })

  const contract = await prisma.contract.findUnique({
    where: { id, workspaceId: member.workspaceId },
    include: {
      counterparty: { select: { name: true } },
      sections: { orderBy: { order: 'asc' } },
      legalApprover: { select: { userId: true } },
    },
  })
  if (!contract) return new NextResponse('Not Found', { status: 404 })

  const participants = await prisma.contractParticipant.findMany({
    where: { contractId: id },
    select: { memberId: true, accessLevel: true },
  })

  if (!canViewContract(member, { ownerId: contract.ownerId, category: contract.category }, participants)) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  const buffer = await renderToBuffer(
    React.createElement(ContractPdf, {
      title: contract.title,
      category: contract.category,
      counterpartyName: contract.counterparty.name,
      createdAt: contract.createdAt,
      sections: contract.sections,
      legalApprovalStatus: contract.legalApprovalStatus,
      legalApprovedAt: contract.legalApprovedAt,
    })
  )

  const filename = `${contract.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.pdf`
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
