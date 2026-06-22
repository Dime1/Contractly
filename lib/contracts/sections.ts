import { prisma } from '@/lib/db/client'
import type { ContractSection } from '@prisma/client'

export type SectionInput = { order: number; name: string; content: string }

export async function getSections(contractId: string): Promise<ContractSection[]> {
  return prisma.contractSection.findMany({
    where: { contractId },
    orderBy: { order: 'asc' },
  })
}

export async function saveSections(contractId: string, sections: SectionInput[]): Promise<void> {
  await prisma.$transaction([
    prisma.contractSection.deleteMany({ where: { contractId } }),
    prisma.contractSection.createMany({
      data: sections.map((s) => ({ ...s, contractId })),
    }),
  ])
}

export async function getSectionsFromTemplate(
  category: import('@prisma/client').ContractCategory
): Promise<SectionInput[]> {
  const template = await prisma.systemTemplate.findUnique({ where: { category } })
  if (!template) return []
  return template.sections as SectionInput[]
}
