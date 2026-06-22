// Run: npx tsx prisma/seed-templates.ts
import { PrismaClient } from '@prisma/client'
import type { ContractCategory } from '@prisma/client'
import { config } from 'dotenv'

config({ path: '.env.local' })

const prisma = new PrismaClient()

type SectionDef = { order: number; name: string; content: string }

const commonSections = (extra: SectionDef[] = []): SectionDef[] => [
  {
    order: 1,
    name: 'Parties',
    content:
      'This Agreement is entered into between [PARTY 1 NAME], a company incorporated under the laws of the Federal Republic of Nigeria ("Company"), and [PARTY 2 NAME] ("Counterparty"), collectively referred to as "the Parties".',
  },
  {
    order: 2,
    name: 'Recitals',
    content:
      'WHEREAS, the Company desires to engage the Counterparty on the terms and conditions set forth herein, and the Counterparty agrees to provide services/goods on those terms.',
  },
  {
    order: 3,
    name: 'Term',
    content:
      'This Agreement shall commence on [EFFECTIVE DATE] and continue for a period of [DURATION], unless earlier terminated in accordance with the provisions herein.',
  },
  {
    order: 4,
    name: 'Obligations',
    content:
      '[DESCRIBE KEY OBLIGATIONS OF EACH PARTY]. Each Party shall perform its obligations with due care and in accordance with applicable Nigerian law and good industry practice.',
  },
  {
    order: 5,
    name: 'Payment',
    content:
      'In consideration of the services/goods provided, the Company shall pay the Counterparty the sum of ₦[AMOUNT] in accordance with the payment schedule agreed by the Parties. All amounts are exclusive of applicable taxes.',
  },
  ...extra,
  {
    order: 6 + extra.length,
    name: 'Termination',
    content:
      'Either Party may terminate this Agreement by giving [NOTICE PERIOD] days written notice to the other Party. Either Party may terminate immediately for material breach that remains uncured for 14 days after written notice.',
  },
  {
    order: 7 + extra.length,
    name: 'Governing Law',
    content:
      'This Agreement shall be governed by and construed in accordance with the laws of the Federal Republic of Nigeria.',
  },
  {
    order: 8 + extra.length,
    name: 'Dispute Resolution',
    content:
      'Any dispute arising out of or relating to this Agreement shall first be resolved by good-faith negotiation. If unresolved within 30 days, either Party may refer the dispute to arbitration under the Arbitration and Conciliation Act (Cap A18, Laws of the Federation of Nigeria 2004).',
  },
  {
    order: 9 + extra.length,
    name: 'Special Provisions',
    content:
      '[INSERT ANY ADDITIONAL TERMS, CONDITIONS, OR SPECIAL ARRANGEMENTS AGREED BY THE PARTIES].',
  },
]

const TEMPLATES: { name: string; category: ContractCategory; sections: SectionDef[] }[] = [
  {
    name: 'Vendor / Supplier Agreement',
    category: 'VENDOR_SUPPLIER',
    sections: commonSections(),
  },
  {
    name: 'Client / Customer Agreement',
    category: 'CLIENT_CUSTOMER',
    sections: commonSections(),
  },
  {
    name: 'Non-Disclosure Agreement',
    category: 'NDA',
    sections: commonSections([
      {
        order: 6,
        name: 'Definition of Confidential Information',
        content:
          '"Confidential Information" means any technical, financial, commercial, or other information disclosed by one Party to the other, whether in writing, orally, or otherwise, that is designated as confidential or that reasonably should be understood to be confidential given the nature of the information.',
      },
      {
        order: 7,
        name: 'Permitted Disclosures',
        content:
          'Confidential Information may be disclosed only to employees or advisors who have a need to know and are bound by confidentiality obligations no less restrictive than those in this Agreement. Disclosure required by law is permitted provided the receiving Party gives prompt written notice to the disclosing Party.',
      },
      {
        order: 8,
        name: 'Confidentiality Duration',
        content:
          'The obligations of confidentiality shall survive the termination of this Agreement and continue for a period of [CONFIDENTIALITY PERIOD] years from the date of disclosure of each item of Confidential Information.',
      },
    ]),
  },
  {
    name: 'Employment Agreement',
    category: 'EMPLOYMENT',
    sections: commonSections([
      {
        order: 6,
        name: 'Position & Duties',
        content:
          'The Employee is engaged in the position of [JOB TITLE] and shall perform such duties as are consistent with that position and as may be assigned by the Company from time to time.',
      },
      {
        order: 7,
        name: 'Probation Period',
        content:
          'The Employee shall serve a probation period of [PROBATION MONTHS] months. During this period, either Party may terminate this Agreement by giving [NOTICE] days written notice.',
      },
      {
        order: 8,
        name: 'Benefits & Leave',
        content:
          'The Employee is entitled to [ANNUAL LEAVE DAYS] days of paid annual leave per year, sick leave in accordance with Nigerian law, and such other benefits as the Company may specify in its HR policy.',
      },
      {
        order: 9,
        name: 'IP Assignment',
        content:
          'All intellectual property created by the Employee in the course of employment shall be the exclusive property of the Company. The Employee hereby assigns to the Company all right, title, and interest in such intellectual property.',
      },
    ]),
  },
  {
    name: 'Contractor / Freelancer Agreement',
    category: 'CONTRACTOR_FREELANCER',
    sections: commonSections(),
  },
  {
    name: 'Lease / Tenancy Agreement',
    category: 'LEASE_TENANCY',
    sections: commonSections([
      {
        order: 6,
        name: 'Property Description',
        content:
          'The Landlord agrees to let and the Tenant agrees to take the premises situated at [PROPERTY ADDRESS] ("the Property") for the term and at the rent hereinafter reserved.',
      },
      {
        order: 7,
        name: 'Rent & Deposit',
        content:
          'The Tenant shall pay rent of ₦[RENT AMOUNT] per [PERIOD] in advance. A security deposit of ₦[DEPOSIT AMOUNT] shall be paid upon execution and refunded within 30 days of vacation, less any deductions for damages beyond fair wear and tear.',
      },
      {
        order: 8,
        name: 'Maintenance Responsibilities',
        content:
          "The Tenant shall keep the Property in good repair and condition. Structural repairs and maintenance of major systems (roof, plumbing, electrical) shall be the responsibility of the Landlord unless caused by the Tenant's negligence.",
      },
    ]),
  },
  {
    name: 'Loan / Financing Agreement',
    category: 'LOAN_FINANCING',
    sections: commonSections([
      {
        order: 6,
        name: 'Principal & Interest Rate',
        content:
          'The Lender agrees to lend to the Borrower the principal sum of ₦[PRINCIPAL AMOUNT] ("the Loan") at an annual interest rate of [INTEREST RATE]%, calculated on the outstanding balance.',
      },
      {
        order: 7,
        name: 'Repayment Schedule',
        content:
          'The Borrower shall repay the Loan in [NUMBER] equal instalments of ₦[INSTALMENT AMOUNT] each, commencing on [FIRST REPAYMENT DATE] and continuing on the same date of each subsequent [PERIOD].',
      },
      {
        order: 8,
        name: 'Default & Remedies',
        content:
          "The Loan shall become immediately due and payable upon the Borrower's failure to make any payment within 14 days of its due date, insolvency, or any other material breach of this Agreement. The Lender shall be entitled to recover reasonable costs of enforcement.",
      },
    ]),
  },
  {
    name: 'Distribution / Reseller Agreement',
    category: 'DISTRIBUTION_RESELLER',
    sections: commonSections(),
  },
  {
    name: 'Partnership / JV Agreement',
    category: 'PARTNERSHIP_JV',
    sections: commonSections(),
  },
]

async function main() {
  let created = 0
  let skipped = 0
  for (const t of TEMPLATES) {
    const existing = await prisma.systemTemplate.findUnique({ where: { category: t.category } })
    if (existing) {
      skipped++
      console.log(`  skip ${t.name} (already exists)`)
      continue
    }
    await prisma.systemTemplate.create({
      data: { name: t.name, category: t.category, sections: t.sections },
    })
    console.log(`  ✓ ${t.name}`)
    created++
  }
  console.log(`\nDone. Created ${created}, skipped ${skipped}.`)
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
