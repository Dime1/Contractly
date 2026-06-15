import { prisma } from './client'

export async function getContractsByWorkspace(workspaceId: string) {
  return prisma.contract.findMany({
    where: { workspaceId },
    include: { counterparty: true },
    orderBy: { createdAt: 'desc' },
  })
}

export async function getContractById(id: string, workspaceId: string) {
  return prisma.contract.findFirst({
    where: { id, workspaceId },
    include: {
      counterparty: true,
      owner: true,
      statusEvents: { orderBy: { createdAt: 'desc' } },
    },
  })
}
