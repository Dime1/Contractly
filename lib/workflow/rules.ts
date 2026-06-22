import { prisma } from '@/lib/db/client'
import type { ContractCategory } from '@prisma/client'

export async function requiresLegalApproval(
  workspaceId: string,
  category: ContractCategory
): Promise<boolean> {
  const rule = await prisma.workflowRule.findUnique({
    where: { workspaceId_category: { workspaceId, category } },
  })
  return rule?.requiresLegalApproval ?? false
}

export async function upsertWorkflowRule(
  workspaceId: string,
  category: ContractCategory,
  requiresApproval: boolean
): Promise<void> {
  await prisma.workflowRule.upsert({
    where: { workspaceId_category: { workspaceId, category } },
    create: { workspaceId, category, requiresLegalApproval: requiresApproval },
    update: { requiresLegalApproval: requiresApproval },
  })
}

export async function getWorkflowRules(
  workspaceId: string
): Promise<Array<{ category: ContractCategory; requiresLegalApproval: boolean }>> {
  return prisma.workflowRule.findMany({
    where: { workspaceId },
    select: { category: true, requiresLegalApproval: true },
  })
}
