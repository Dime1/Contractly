import { generateObject } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { z } from 'zod'
import type { ContractCategory } from '@prisma/client'

const SectionSchema = z.object({
  order: z.number().int(),
  name: z.string(),
  content: z.string(),
})

const ContractSectionsSchema = z.object({
  sections: z.array(SectionSchema),
})

export type GeneratedSection = z.infer<typeof SectionSchema>

export type AiQuestionnaire = {
  party1Name: string
  party1Role: string
  party1Address: string
  party2Name: string
  party2Role: string
  party2Address: string
  effectiveDate: string
  termOrEndDate: string
  contractValueNaira?: string
  governingLaw: string
  noticePeriodDays: string
  keyObligations: string
  specialTerms: string
  jobTitle?: string
  probationPeriod?: string
  salary?: string
  leaveEntitlementDays?: string
  propertyAddress?: string
  rentAmount?: string
  depositAmount?: string
  confidentialityPeriod?: string
  permittedDisclosures?: string
  principalAmount?: string
  interestRate?: string
  repaymentSchedule?: string
}

const SYSTEM_PROMPT = `You are an experienced Nigerian contract lawyer. Generate a professionally formatted contract divided into clearly named sections. Use plain, precise English suitable for Nigerian business contracts. Base your response strictly on the information provided — never invent parties, dates, values, or obligations not in the questionnaire. Include all standard Nigerian-law provisions (governing law, dispute resolution via arbitration under the Arbitration and Conciliation Act, notice requirements). Return 7–12 sections ordered logically.`

export async function generateContractSections(
  questionnaire: AiQuestionnaire,
  category: ContractCategory
): Promise<GeneratedSection[]> {
  const { object } = await generateObject({
    model: anthropic('claude-sonnet-4-6'),
    schema: ContractSectionsSchema,
    system: SYSTEM_PROMPT,
    prompt: `Generate a ${category.replace(/_/g, ' ')} contract with these details:\n${JSON.stringify(questionnaire, null, 2)}`,
  })
  return object.sections
}

export async function improveSection(
  sectionName: string,
  sectionContent: string,
  contractContext: string
): Promise<string> {
  const { object } = await generateObject({
    model: anthropic('claude-sonnet-4-6'),
    schema: z.object({ improvedContent: z.string() }),
    system: SYSTEM_PROMPT,
    prompt: `Improve this "${sectionName}" section of a Nigerian contract. Keep the same meaning but make it clearer, more precise, and legally appropriate.\n\nContract context: ${contractContext}\n\nCurrent content:\n${sectionContent}`,
  })
  return object.improvedContent
}
