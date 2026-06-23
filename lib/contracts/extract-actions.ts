'use server'

import { createSupabaseServerClient } from '@/lib/auth/session'
import { prisma } from '@/lib/db/client'
import { generateObject } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { z } from 'zod'
import { PDFParse } from 'pdf-parse'

const extractionSchema = z.object({
  title: z.string().describe('The name/title of the contract'),
  counterpartyName: z.string().describe('The name of the counterparty (the other party, not our company)'),
  counterpartyRole: z.enum(['CLIENT', 'VENDOR', 'PARTNER', 'EMPLOYEE', 'LANDLORD', 'OTHER']).describe('Role of the counterparty'),
  counterpartyContact: z.string().optional().describe('Email or phone of counterparty if mentioned'),
  category: z.enum([
    'VENDOR_SUPPLIER', 'CLIENT_CUSTOMER', 'DISTRIBUTION_RESELLER', 'LOAN_FINANCING',
    'EMPLOYMENT', 'CONTRACTOR_FREELANCER', 'NDA', 'TERMINATION_SETTLEMENT',
    'LEASE_TENANCY', 'PARTNERSHIP_JV', 'SHAREHOLDER_GOVERNANCE', 'OTHER',
  ]).describe('Contract category'),
  effectiveDate: z.string().optional().describe('Effective/start date in YYYY-MM-DD format'),
  endDate: z.string().optional().describe('End/expiry date in YYYY-MM-DD format'),
  termLengthMonths: z.number().optional().describe('Term length in months if stated'),
  renewalType: z.enum(['AUTO_RENEW', 'MANUAL_RENEW', 'FIXED_TERM']).describe('How the contract renews'),
  noticePeriodDays: z.number().optional().describe('Notice period in days required to terminate or decline renewal'),
  contractValueNaira: z.number().optional().describe('Total contract value in Nigerian Naira (NGN)'),
})

export type ExtractionResult = z.infer<typeof extractionSchema>
export type ExtractActionState = { extracted: ExtractionResult; filename: string } | { error: string } | null

export async function extractContractFromPdf(
  _prev: ExtractActionState,
  formData: FormData
): Promise<ExtractActionState> {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const member = await prisma.workspaceMember.findFirst({ where: { userId: user.id } })
  if (!member) return { error: 'Not authenticated.' }

  const file = formData.get('contract_pdf') as File | null
  if (!file || file.size === 0) return { error: 'Please select a PDF file.' }
  if (!file.name.toLowerCase().endsWith('.pdf')) return { error: 'Only PDF files are supported.' }
  if (file.size > 10 * 1024 * 1024) return { error: 'File must be under 10 MB.' }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const parser = new PDFParse({ data: buffer })
    const parsed = await parser.getText()
    const text = parsed.text.slice(0, 15000) // cap at 15k chars to stay within context limits

    if (!text || text.trim().length < 50) {
      return { error: 'Could not extract text from this PDF. The file may be scanned or image-based.' }
    }

    const { object } = await generateObject({
      model: anthropic('claude-haiku-4-5-20251001'),
      schema: extractionSchema,
      prompt: `Extract the key contract metadata from the following contract text. For dates, use YYYY-MM-DD format. For the counterparty, identify the other party (not the party that would be using a contract management tool — i.e. the vendor, client, partner, etc.). If a field cannot be determined from the text, omit it or use a sensible default.

CONTRACT TEXT:
${text}`,
    })

    return { extracted: object, filename: file.name }
  } catch (e) {
    console.error('[extractContractFromPdf]', e)
    return { error: 'AI extraction failed. Please try again or fill in the details manually.' }
  }
}
