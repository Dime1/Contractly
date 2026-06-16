export type ContractStatus =
  | 'draft'
  | 'pending_signature'
  | 'active'
  | 'expiring_soon'
  | 'expired'
  | 'terminated'
  | 'renewed'
  | 'superseded'
  | 'archived';

export type ContractCategory =
  | 'Commercial'
  | 'Confidentiality & IP'
  | 'Employment'
  | 'Property & Premises'
  | 'Corporate & Governance'
  | 'Finance'
  | 'Dispute & Resolution';

export type RenewalType = 'auto' | 'manual' | 'none';

export type TeamRole = 'Admin' | 'Manager' | 'Member' | 'Viewer';

export interface Contract {
  id: string;
  name: string;
  counterparty: string;
  category: ContractCategory;
  status: ContractStatus;
  owner: string;
  ownerInitials: string;
  value: number | null;
  startDate: string;
  endDate: string | null;
  renewalType: RenewalType;
  noticePeriod: number;
  daysUntilExpiry: number | null;
  noticePeriodDeadlineDays?: number;
  pendingDays?: number;
  obligationDueDays?: number;
  description?: string;
  versions?: ContractVersion[];
}

export interface ContractVersion {
  version: string;
  date: string;
  type: 'original' | 'amendment' | 'renewal' | 'superseded';
  note: string;
}

export interface Template {
  id: string;
  name: string;
  category: ContractCategory;
  lastReviewed: string;
  description: string;
  popular?: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  initials: string;
  avatarColor: string;
  joinedDate: string;
  lastActive: string;
}

export const mockContracts: Contract[] = [
  {
    id: 'c001',
    name: 'Office Lease Agreement — Canary Wharf',
    counterparty: 'PropertyGroup UK Ltd',
    category: 'Property & Premises',
    status: 'active',
    owner: 'Sarah Chen',
    ownerInitials: 'SC',
    value: 48000,
    startDate: '2022-07-01',
    endDate: '2026-06-30',
    renewalType: 'manual',
    noticePeriod: 90,
    daysUntilExpiry: 15,
    noticePeriodDeadlineDays: 3,
    description: 'Primary office lease for HQ premises at One Canada Square, Canary Wharf. Includes 4,200 sq ft of Grade A office space on the 22nd floor.',
    versions: [
      { version: 'v1.0', date: '2022-07-01', type: 'original', note: 'Original 4-year lease signed' },
      { version: 'v1.1', date: '2023-09-15', type: 'amendment', note: 'Amendment to extend parking allocation (+4 bays)' },
    ],
  },
  {
    id: 'c002',
    name: 'Master Service Agreement',
    counterparty: 'GlobalConsult Ltd',
    category: 'Commercial',
    status: 'expiring_soon',
    owner: 'James Morrison',
    ownerInitials: 'JM',
    value: 250000,
    startDate: '2023-01-15',
    endDate: '2026-07-15',
    renewalType: 'manual',
    noticePeriod: 60,
    daysUntilExpiry: 30,
    noticePeriodDeadlineDays: 5,
    description: 'Master service agreement governing all consulting and advisory engagements with GlobalConsult. Covers strategy, transformation, and digital advisory services.',
    versions: [
      { version: 'v1.0', date: '2023-01-15', type: 'original', note: 'Original MSA signed' },
    ],
  },
  {
    id: 'c003',
    name: 'Software Development MSA',
    counterparty: 'DevTeam Offshore Ltd',
    category: 'Commercial',
    status: 'pending_signature',
    owner: 'Emily Rodriguez',
    ownerInitials: 'ER',
    value: 85000,
    startDate: '2026-06-20',
    endDate: '2027-06-19',
    renewalType: 'manual',
    noticePeriod: 30,
    daysUntilExpiry: 369,
    pendingDays: 9,
    description: 'Agreement for outsourced software development services including web, mobile, and backend development. Includes SLA provisions and IP assignment clauses.',
    versions: [
      { version: 'v1.0 (draft)', date: '2026-06-06', type: 'original', note: 'Draft sent for signature via DocuSign' },
    ],
  },
  {
    id: 'c004',
    name: 'Warehouse Premises Lease',
    counterparty: 'IndustrialProps Holdings',
    category: 'Property & Premises',
    status: 'expiring_soon',
    owner: 'Sarah Chen',
    ownerInitials: 'SC',
    value: 36000,
    startDate: '2023-07-01',
    endDate: '2026-07-13',
    renewalType: 'manual',
    noticePeriod: 60,
    daysUntilExpiry: 28,
    description: 'Warehouse and logistics space of 8,500 sq ft in Feltham Industrial Estate. Used for inventory storage and last-mile distribution.',
    versions: [
      { version: 'v1.0', date: '2023-07-01', type: 'original', note: 'Original 3-year lease signed' },
    ],
  },
  {
    id: 'c005',
    name: 'Distribution Agreement — DACH Region',
    counterparty: 'EuroDistrib GmbH',
    category: 'Commercial',
    status: 'active',
    owner: 'James Morrison',
    ownerInitials: 'JM',
    value: 180000,
    startDate: '2025-01-01',
    endDate: '2027-12-31',
    renewalType: 'auto',
    noticePeriod: 90,
    daysUntilExpiry: 565,
    obligationDueDays: 10,
    description: 'Exclusive distribution rights for DACH region (Germany, Austria, Switzerland). Includes minimum purchase commitments and territory exclusivity provisions.',
    versions: [
      { version: 'v1.0', date: '2025-01-01', type: 'original', note: 'Original distribution agreement' },
    ],
  },
  {
    id: 'c006',
    name: 'Annual Review Obligation — CEO Contract',
    counterparty: 'John Smith (CEO)',
    category: 'Employment',
    status: 'active',
    owner: 'Sarah Chen',
    ownerInitials: 'SC',
    value: 220000,
    startDate: '2021-03-01',
    endDate: null,
    renewalType: 'none',
    noticePeriod: 180,
    daysUntilExpiry: null,
    obligationDueDays: 12,
    description: 'Executive employment agreement for Chief Executive Officer. Open-ended contract with 6-month notice period on both sides. Annual performance review required.',
    versions: [
      { version: 'v1.0', date: '2021-03-01', type: 'original', note: 'Original employment contract' },
      { version: 'v2.0', date: '2023-04-01', type: 'amendment', note: 'Compensation review and updated equity terms' },
    ],
  },
  {
    id: 'c007',
    name: 'Software License Agreement — Enterprise',
    counterparty: 'TechCorp Solutions Inc.',
    category: 'Commercial',
    status: 'active',
    owner: 'Michael Thompson',
    ownerInitials: 'MT',
    value: 120000,
    startDate: '2025-06-01',
    endDate: '2026-05-31',
    renewalType: 'auto',
    noticePeriod: 60,
    daysUntilExpiry: 350,
    description: 'Enterprise license for productivity suite. Covers 250 seats with priority support and SLA guarantees.',
    versions: [
      { version: 'v1.0', date: '2024-06-01', type: 'original', note: 'Original license' },
      { version: 'v2.0', date: '2025-06-01', type: 'renewal', note: 'Annual renewal with 5% uplift' },
    ],
  },
  {
    id: 'c008',
    name: 'Mutual NDA — Strategic Partnership',
    counterparty: 'Apex Innovations Ltd',
    category: 'Confidentiality & IP',
    status: 'active',
    owner: 'Emily Rodriguez',
    ownerInitials: 'ER',
    value: null,
    startDate: '2026-01-10',
    endDate: '2028-01-09',
    renewalType: 'none',
    noticePeriod: 30,
    daysUntilExpiry: 574,
    description: 'Mutual non-disclosure agreement governing information sharing for potential strategic partnership discussions.',
  },
  {
    id: 'c009',
    name: 'Data Processing Agreement',
    counterparty: 'CloudHost Provider Ltd',
    category: 'Confidentiality & IP',
    status: 'active',
    owner: 'Michael Thompson',
    ownerInitials: 'MT',
    value: null,
    startDate: '2023-05-15',
    endDate: '2026-05-14',
    renewalType: 'auto',
    noticePeriod: 60,
    daysUntilExpiry: 334,
    description: 'GDPR-compliant data processing agreement with cloud infrastructure provider. Governs handling of personal data processed on behalf of the controller.',
  },
  {
    id: 'c010',
    name: 'Sales Partnership Agreement',
    counterparty: 'SalesForce Partners Ltd',
    category: 'Commercial',
    status: 'draft',
    owner: 'James Morrison',
    ownerInitials: 'JM',
    value: 95000,
    startDate: '2026-07-01',
    endDate: '2028-06-30',
    renewalType: 'manual',
    noticePeriod: 90,
    daysUntilExpiry: null,
    description: 'Partnership agreement for co-selling and joint go-to-market activities. Under legal review.',
  },
  {
    id: 'c011',
    name: 'Shareholders Agreement',
    counterparty: 'Founding Team',
    category: 'Corporate & Governance',
    status: 'active',
    owner: 'Sarah Chen',
    ownerInitials: 'SC',
    value: null,
    startDate: '2019-06-01',
    endDate: null,
    renewalType: 'none',
    noticePeriod: 0,
    daysUntilExpiry: null,
    description: 'Core shareholders agreement governing equity structure, voting rights, drag-along and tag-along provisions for founding team.',
    versions: [
      { version: 'v1.0', date: '2019-06-01', type: 'original', note: 'Founding shareholders agreement' },
      { version: 'v1.1', date: '2021-03-01', type: 'amendment', note: 'Amendment for Series A investment' },
      { version: 'v2.0', date: '2023-09-01', type: 'renewal', note: 'Updated for Series B round' },
    ],
  },
  {
    id: 'c012',
    name: 'Commercial Loan Facility',
    counterparty: 'National Business Bank',
    category: 'Finance',
    status: 'active',
    owner: 'Sarah Chen',
    ownerInitials: 'SC',
    value: 500000,
    startDate: '2024-01-01',
    endDate: '2029-01-01',
    renewalType: 'none',
    noticePeriod: 90,
    daysUntilExpiry: 930,
    description: '£500k revolving credit facility for working capital purposes. Interest rate: SONIA + 2.5%.',
  },
  {
    id: 'c013',
    name: 'IT Support & Maintenance SLA',
    counterparty: 'TechSupport Direct Ltd',
    category: 'Commercial',
    status: 'renewed',
    owner: 'Michael Thompson',
    ownerInitials: 'MT',
    value: 24000,
    startDate: '2026-04-01',
    endDate: '2027-03-31',
    renewalType: 'auto',
    noticePeriod: 30,
    daysUntilExpiry: 290,
    description: 'Annual IT support and maintenance contract. Includes 24/7 helpdesk, on-site support, and hardware maintenance.',
    versions: [
      { version: 'v1.0', date: '2024-04-01', type: 'original', note: 'Original 1-year SLA' },
      { version: 'v2.0', date: '2025-04-01', type: 'renewal', note: 'First renewal — same terms' },
      { version: 'v3.0', date: '2026-04-01', type: 'renewal', note: 'Second renewal — upgraded to premium tier' },
    ],
  },
  {
    id: 'c014',
    name: 'Consulting Agreement — Strategy',
    counterparty: 'Mark Holloway (Advisor)',
    category: 'Commercial',
    status: 'terminated',
    owner: 'Emily Rodriguez',
    ownerInitials: 'ER',
    value: 60000,
    startDate: '2024-01-01',
    endDate: '2025-12-31',
    renewalType: 'none',
    noticePeriod: 30,
    daysUntilExpiry: 0,
    description: 'Advisory consulting agreement. Terminated early by mutual agreement in Q3 2025.',
  },
  {
    id: 'c015',
    name: 'IP Assignment Agreement',
    counterparty: 'Previous CTO (Jane Doe)',
    category: 'Confidentiality & IP',
    status: 'archived',
    owner: 'Sarah Chen',
    ownerInitials: 'SC',
    value: null,
    startDate: '2019-06-01',
    endDate: '2019-06-01',
    renewalType: 'none',
    noticePeriod: 0,
    daysUntilExpiry: 0,
    description: 'IP assignment from founding CTO. All IP created during employment period assigned to company.',
  },
  {
    id: 'c016',
    name: 'Non-Compete Agreement',
    counterparty: 'Former Head of Sales',
    category: 'Confidentiality & IP',
    status: 'expired',
    owner: 'James Morrison',
    ownerInitials: 'JM',
    value: null,
    startDate: '2024-03-01',
    endDate: '2025-03-01',
    renewalType: 'none',
    noticePeriod: 0,
    daysUntilExpiry: 0,
    description: '12-month post-employment non-compete and non-solicitation agreement.',
  },
  {
    id: 'c017',
    name: 'Marketing Agency Retainer',
    counterparty: 'BrandCraft Agency',
    category: 'Commercial',
    status: 'draft',
    owner: 'Lisa Park',
    ownerInitials: 'LP',
    value: 42000,
    startDate: '2026-07-01',
    endDate: '2027-06-30',
    renewalType: 'manual',
    noticePeriod: 30,
    daysUntilExpiry: null,
    description: 'Monthly retainer for brand, content marketing, and paid media services.',
  },
  {
    id: 'c018',
    name: 'Equipment Maintenance Contract',
    counterparty: 'TechMaint Solutions',
    category: 'Commercial',
    status: 'active',
    owner: 'Michael Thompson',
    ownerInitials: 'MT',
    value: 18000,
    startDate: '2025-09-01',
    endDate: '2026-08-31',
    renewalType: 'auto',
    noticePeriod: 30,
    daysUntilExpiry: 77,
    description: 'Annual maintenance and calibration contract for server room and data centre equipment.',
  },
];

export const actionItems = [
  {
    id: 'a1',
    urgency: 'red' as const,
    urgencyLabel: 'Notice Period — 3 Days',
    urgencyText: 'Notice deadline in 3 days',
    contractId: 'c001',
    contractName: 'Office Lease Agreement — Canary Wharf',
    counterparty: 'PropertyGroup UK Ltd',
    status: 'active' as ContractStatus,
    category: 'Property & Premises' as ContractCategory,
    dueText: '3 days',
    actionType: 'notice_period',
  },
  {
    id: 'a2',
    urgency: 'red' as const,
    urgencyLabel: 'Notice Period — 5 Days',
    urgencyText: 'Notice deadline in 5 days',
    contractId: 'c002',
    contractName: 'Master Service Agreement',
    counterparty: 'GlobalConsult Ltd',
    status: 'expiring_soon' as ContractStatus,
    category: 'Commercial' as ContractCategory,
    dueText: '5 days',
    actionType: 'notice_period',
  },
  {
    id: 'a3',
    urgency: 'amber' as const,
    urgencyLabel: 'Pending Signature — 9 Days',
    urgencyText: 'Awaiting counterparty signature',
    contractId: 'c003',
    contractName: 'Software Development MSA',
    counterparty: 'DevTeam Offshore Ltd',
    status: 'pending_signature' as ContractStatus,
    category: 'Commercial' as ContractCategory,
    dueText: '9 days pending',
    actionType: 'pending_signature',
  },
  {
    id: 'a4',
    urgency: 'amber' as const,
    urgencyLabel: 'Expiring in 28 Days',
    urgencyText: 'No renewal action taken',
    contractId: 'c004',
    contractName: 'Warehouse Premises Lease',
    counterparty: 'IndustrialProps Holdings',
    status: 'expiring_soon' as ContractStatus,
    category: 'Property & Premises' as ContractCategory,
    dueText: '28 days',
    actionType: 'expiring',
  },
  {
    id: 'a5',
    urgency: 'amber' as const,
    urgencyLabel: 'Expiring in 30 Days',
    urgencyText: 'Notice period window closing',
    contractId: 'c002',
    contractName: 'Master Service Agreement',
    counterparty: 'GlobalConsult Ltd',
    status: 'expiring_soon' as ContractStatus,
    category: 'Commercial' as ContractCategory,
    dueText: '30 days',
    actionType: 'expiring',
  },
  {
    id: 'a6',
    urgency: 'blue' as const,
    urgencyLabel: 'Obligation Due — 10 Days',
    urgencyText: 'Quarterly report submission due',
    contractId: 'c005',
    contractName: 'Distribution Agreement — DACH Region',
    counterparty: 'EuroDistrib GmbH',
    status: 'active' as ContractStatus,
    category: 'Commercial' as ContractCategory,
    dueText: '10 days',
    actionType: 'obligation',
  },
  {
    id: 'a7',
    urgency: 'blue' as const,
    urgencyLabel: 'Obligation Due — 12 Days',
    urgencyText: 'Annual salary review required per contract',
    contractId: 'c006',
    contractName: 'CEO Employment Contract',
    counterparty: 'John Smith (CEO)',
    status: 'active' as ContractStatus,
    category: 'Employment' as ContractCategory,
    dueText: '12 days',
    actionType: 'obligation',
  },
];

export const mockTemplates: Template[] = [
  { id: 't01', name: 'Master Service Agreement (MSA)', category: 'Commercial', lastReviewed: '2026-04-10', description: 'Comprehensive framework governing ongoing commercial service engagements.', popular: true },
  { id: 't02', name: 'Software License Agreement', category: 'Commercial', lastReviewed: '2026-03-22', description: 'Licence terms for proprietary software, SaaS, and digital products.' },
  { id: 't03', name: 'Sales Partnership Agreement', category: 'Commercial', lastReviewed: '2026-02-14', description: 'Co-sell and reseller partnership structure with revenue share provisions.' },
  { id: 't04', name: 'Distribution Agreement', category: 'Commercial', lastReviewed: '2026-01-30', description: 'Exclusive or non-exclusive distribution rights by territory or channel.' },
  { id: 't05', name: 'Service Level Agreement (SLA)', category: 'Commercial', lastReviewed: '2026-04-01', description: 'Uptime, response times, escalation procedures, and remedies.', popular: true },
  { id: 't06', name: 'Mutual NDA', category: 'Confidentiality & IP', lastReviewed: '2026-05-01', description: 'Bilateral confidentiality obligations for exploratory discussions.', popular: true },
  { id: 't07', name: 'One-Way NDA', category: 'Confidentiality & IP', lastReviewed: '2026-05-01', description: 'Unilateral disclosure agreement protecting disclosing party.' },
  { id: 't08', name: 'IP Assignment Agreement', category: 'Confidentiality & IP', lastReviewed: '2025-11-20', description: 'Full assignment of intellectual property rights to the company.' },
  { id: 't09', name: 'Data Processing Agreement (DPA)', category: 'Confidentiality & IP', lastReviewed: '2026-03-15', description: 'GDPR Article 28-compliant DPA for processors handling personal data.', popular: true },
  { id: 't10', name: 'Employment Contract — Standard', category: 'Employment', lastReviewed: '2026-04-20', description: 'Full-time employment agreement with standard UK employment terms.' },
  { id: 't11', name: 'Contractor / Consultant Agreement', category: 'Employment', lastReviewed: '2026-04-18', description: 'IR35-aware independent contractor engagement letter.' },
  { id: 't12', name: 'Non-Compete Agreement', category: 'Employment', lastReviewed: '2025-12-05', description: 'Post-employment restrictions on competition and client solicitation.' },
  { id: 't13', name: 'Commercial Lease Agreement', category: 'Property & Premises', lastReviewed: '2025-09-12', description: 'Full commercial property lease for office, retail, or industrial premises.' },
  { id: 't14', name: 'Sublease Agreement', category: 'Property & Premises', lastReviewed: '2025-09-12', description: 'Subletting template with landlord consent provisions.' },
  { id: 't15', name: 'Shareholders Agreement', category: 'Corporate & Governance', lastReviewed: '2026-01-10', description: 'Governance, voting, and exit provisions for company shareholders.' },
  { id: 't16', name: 'Board Resolution Template', category: 'Corporate & Governance', lastReviewed: '2026-05-15', description: 'Standard form resolution for board-level decisions and approvals.' },
  { id: 't17', name: 'Loan Agreement', category: 'Finance', lastReviewed: '2025-10-30', description: 'Term loan or revolving credit facility with standard financial covenants.' },
  { id: 't18', name: 'Investment Agreement (SAFE)', category: 'Finance', lastReviewed: '2025-11-01', description: 'Simple Agreement for Future Equity for early-stage fundraising.' },
  { id: 't19', name: 'Settlement Agreement', category: 'Dispute & Resolution', lastReviewed: '2025-08-20', description: 'Full and final settlement of commercial disputes with release of claims.' },
  { id: 't20', name: 'Mediation Agreement', category: 'Dispute & Resolution', lastReviewed: '2025-07-10', description: 'Terms governing mediation process and mediator appointment.' },
];

export const mockTeamMembers: TeamMember[] = [
  { id: 'u1', name: 'Sarah Chen', email: 'sarah.chen@contractly.io', role: 'Admin', initials: 'SC', avatarColor: 'bg-indigo-600', joinedDate: '2021-01-15', lastActive: '2026-06-15' },
  { id: 'u2', name: 'James Morrison', email: 'james.morrison@contractly.io', role: 'Manager', initials: 'JM', avatarColor: 'bg-emerald-600', joinedDate: '2022-03-01', lastActive: '2026-06-14' },
  { id: 'u3', name: 'Emily Rodriguez', email: 'emily.rodriguez@contractly.io', role: 'Manager', initials: 'ER', avatarColor: 'bg-violet-600', joinedDate: '2022-07-15', lastActive: '2026-06-15' },
  { id: 'u4', name: 'Michael Thompson', email: 'michael.t@contractly.io', role: 'Member', initials: 'MT', avatarColor: 'bg-amber-600', joinedDate: '2023-01-10', lastActive: '2026-06-13' },
  { id: 'u5', name: 'Lisa Park', email: 'lisa.park@contractly.io', role: 'Member', initials: 'LP', avatarColor: 'bg-rose-600', joinedDate: '2023-06-01', lastActive: '2026-06-12' },
  { id: 'u6', name: 'David Wilson', email: 'david.wilson@contractly.io', role: 'Member', initials: 'DW', avatarColor: 'bg-teal-600', joinedDate: '2024-02-15', lastActive: '2026-06-15' },
  { id: 'u7', name: 'Anna Kowalski', email: 'anna.k@contractly.io', role: 'Viewer', initials: 'AK', avatarColor: 'bg-orange-600', joinedDate: '2024-09-01', lastActive: '2026-06-10' },
  { id: 'u8', name: 'Robert Okafor', email: 'robert.o@contractly.io', role: 'Viewer', initials: 'RO', avatarColor: 'bg-cyan-600', joinedDate: '2025-01-20', lastActive: '2026-06-08' },
];

export const statusConfig: Record<ContractStatus, { label: string; bg: string; text: string; border: string }> = {
  draft: { label: 'Draft', bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200' },
  pending_signature: { label: 'Pending Signature', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  active: { label: 'Active', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  expiring_soon: { label: 'Expiring Soon', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  expired: { label: 'Expired', bg: 'bg-gray-100', text: 'text-gray-500', border: 'border-gray-200' },
  terminated: { label: 'Terminated', bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200' },
  renewed: { label: 'Renewed', bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
  superseded: { label: 'Superseded', bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-slate-200' },
  archived: { label: 'Archived', bg: 'bg-slate-100', text: 'text-slate-500', border: 'border-slate-200' },
};

// Mock values are naira-scale placeholders.
// Real contract values are stored as kobo (integer); divide by 100 to display naira.
export const formatCurrency = (value: number | null): string => {
  if (value === null) return '—';
  if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₦${(value / 1_000).toFixed(0)}k`;
  return `₦${value.toLocaleString()}`;
};

export const renewalCalendarEvents = [
  { id: 'e1', contractName: 'Software License Agreement', counterparty: 'TechCorp Solutions', date: '2026-06-20', type: 'expiring_soon' as ContractStatus, daysLeft: 5 },
  { id: 'e2', contractName: 'Office Lease Agreement', counterparty: 'PropertyGroup UK', date: '2026-06-18', type: 'active' as ContractStatus, daysLeft: 3, isNoticeDeadline: true },
  { id: 'e3', contractName: 'Warehouse Premises Lease', counterparty: 'IndustrialProps', date: '2026-07-13', type: 'expiring_soon' as ContractStatus, daysLeft: 28 },
  { id: 'e4', contractName: 'Master Service Agreement', counterparty: 'GlobalConsult Ltd', date: '2026-07-15', type: 'expiring_soon' as ContractStatus, daysLeft: 30 },
  { id: 'e5', contractName: 'Equipment Maintenance Contract', counterparty: 'TechMaint Solutions', date: '2026-08-31', type: 'active' as ContractStatus, daysLeft: 77 },
  { id: 'e6', contractName: 'Data Processing Agreement', counterparty: 'CloudHost Provider', date: '2026-05-14', type: 'renewed' as ContractStatus, daysLeft: 0 },
  { id: 'e7', contractName: 'Software License Agreement', counterparty: 'TechCorp Solutions', date: '2026-05-31', type: 'renewed' as ContractStatus, daysLeft: 0 },
  { id: 'e8', contractName: 'Distribution Agreement', counterparty: 'EuroDistrib GmbH', date: '2027-12-31', type: 'active' as ContractStatus, daysLeft: 565 },
];
