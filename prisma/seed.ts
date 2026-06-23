// Run: SEED_USER_ID=<your-supabase-user-uuid> npx tsx prisma/seed.ts
import { PrismaClient } from '@prisma/client'
import type { ContractStatus, ContractCategory, RenewalType, CounterpartyRole } from '@prisma/client'
import { config } from 'dotenv'

config({ path: '.env.local' })

const prisma = new PrismaClient()

const userId = process.env.SEED_USER_ID ?? ''
if (!userId) {
  console.error(
    'Missing SEED_USER_ID.\n' +
    'Usage: SEED_USER_ID=<your-supabase-uuid> npx tsx prisma/seed.ts\n' +
    'Find your user UUID in Supabase dashboard → Authentication → Users.'
  )
  process.exit(1)
}

const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000)

async function main() {
  const existing = await prisma.workspaceMember.findFirst({ where: { userId } })

  let workspaceId: string
  let memberId: string

  if (existing) {
    workspaceId = existing.workspaceId
    memberId = existing.id
    console.log(`Reusing workspace ${workspaceId}`)
  } else {
    const ws = await prisma.workspace.create({ data: { name: 'Contractly Demo' } })
    const m = await prisma.workspaceMember.create({
      data: { workspaceId: ws.id, userId, role: 'ADMIN' },
    })
    workspaceId = ws.id
    memberId = m.id
    console.log(`Created workspace ${workspaceId}`)
  }

  // Counterparties
  const [dangote, safaricom, gtbank, lekki, adeola] = await Promise.all([
    prisma.counterparty.create({ data: { workspaceId, name: 'Dangote Industries Ltd', role: 'VENDOR' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'Safaricom Nigeria', role: 'CLIENT' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'GTBank PLC', role: 'CLIENT' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'Lekki Logistics Park Ltd', role: 'LANDLORD' as CounterpartyRole } }),
    prisma.counterparty.create({ data: { workspaceId, name: 'Adeola Ipaye & Associates', role: 'CONTRACTOR' as CounterpartyRole } }),
  ])

  type SeedContract = {
    title: string
    category: ContractCategory
    counterpartyId: string
    status: ContractStatus
    renewalType: RenewalType
    effectiveDate: Date
    endDate: Date | null
    noticePeriodDays: number
    contractValueKobo: number | null
  }

  const seedContracts: SeedContract[] = [
    {
      title: 'Annual Software License — Dangote',
      category: 'VENDOR_SUPPLIER',
      counterpartyId: dangote.id,
      status: 'ACTIVE',
      renewalType: 'AUTO_EVERGREEN',
      effectiveDate: daysFromNow(-365),
      endDate: daysFromNow(45),
      noticePeriodDays: 30,
      contractValueKobo: 12_000_000 * 100,
    },
    {
      title: 'Office Space Lease — Lekki',
      category: 'LEASE_TENANCY',
      counterpartyId: lekki.id,
      status: 'ACTIVE',
      renewalType: 'FIXED_TERM',
      effectiveDate: daysFromNow(-180),
      endDate: daysFromNow(185),
      noticePeriodDays: 60,
      contractValueKobo: 5_400_000 * 100,
    },
    {
      title: 'Master Service Agreement — Safaricom',
      category: 'CLIENT_CUSTOMER',
      counterpartyId: safaricom.id,
      status: 'ACTIVE',
      renewalType: 'FIXED_TERM',
      effectiveDate: daysFromNow(-90),
      endDate: daysFromNow(275),
      noticePeriodDays: 30,
      contractValueKobo: 8_500_000 * 100,
    },
    {
      title: 'Overdraft Facility — GTBank',
      category: 'LOAN_FINANCING',
      counterpartyId: gtbank.id,
      status: 'PENDING_SIGNATURE',
      renewalType: 'ONE_TIME',
      effectiveDate: daysFromNow(-7),
      endDate: daysFromNow(358),
      noticePeriodDays: 90,
      contractValueKobo: 50_000_000 * 100,
    },
    {
      title: 'Legal Retainer — Adeola Ipaye',
      category: 'CONTRACTOR_FREELANCER',
      counterpartyId: adeola.id,
      status: 'DRAFT',
      renewalType: 'MANUAL',
      effectiveDate: daysFromNow(0),
      endDate: daysFromNow(365),
      noticePeriodDays: 30,
      contractValueKobo: 1_800_000 * 100,
    },
    {
      title: 'NDA — Dangote New Product Line',
      category: 'NDA',
      counterpartyId: dangote.id,
      status: 'INACTIVE_EXPIRED',
      renewalType: 'ONE_TIME',
      effectiveDate: daysFromNow(-730),
      endDate: daysFromNow(-365),
      noticePeriodDays: 30,
      contractValueKobo: null,
    },
    {
      title: 'Distribution Agreement — Safaricom',
      category: 'DISTRIBUTION_RESELLER',
      counterpartyId: safaricom.id,
      status: 'ACTIVE',
      renewalType: 'AUTO_EVERGREEN',
      effectiveDate: daysFromNow(-60),
      endDate: daysFromNow(20),
      noticePeriodDays: 14,
      contractValueKobo: 3_200_000 * 100,
    },
  ]

  for (const c of seedContracts) {
    const contract = await prisma.contract.create({
      data: {
        ...c,
        workspaceId,
        ownerId: memberId,
        statusEvents: {
          create: {
            toStatus: c.status,
            triggeredBy: 'seed',
          },
        },
      },
    })
    console.log(`  ✓ ${contract.title} [${contract.status}]`)
  }

  console.log(`\nSeeded ${seedContracts.length} contracts into workspace ${workspaceId}.`)
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
