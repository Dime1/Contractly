Contractly PRD	v1.0 — June 2026

**CONTRACTLY**

*with Contractly Connect*

**Product Requirements Document**

B2B Contract Lifecycle Management for Nigerian SMEs, with an Integrated B2C Lawyer-Matching Marketplace

Version 1.0

June 2026

Status: Draft for Founding Team Review

# 1. Executive Summary

Contractly is a B2B SaaS platform that gives Nigerian SMEs a structured, affordable way to draft, negotiate, sign, store, and track commercial contracts under Nigerian law — replacing the current default of downloaded templates, WhatsApp agreements, and reactive lawyer engagements.

The product is built around a core insight that emerged from research into Nigeria's MSME and legal services landscape: the problem is not the absence of legal help, but the absence of structure around it. Contracts are signed and then forgotten. There is no system of record for which agreements are still active, which have lapsed, which are approaching renewal, and which obligations are outstanding. This single gap — the lack of an active/inactive contract lifecycle view with renewal intelligence — is the wedge for the entire product.

Contractly Connect is the B2C companion product, modelled on Elmetr (Egypt) — a marketplace that matches individuals and micro-businesses with vetted, affordable lawyers within 24 hours for one-off legal needs (tenancy agreements, employment letters, will drafting, dispute letters, government documentation). Where Contractly is the recurring B2B operating system for a business's contracts, Contractly Connect is the on-demand entry point for individuals and micro-businesses who do not yet need a subscription but need a lawyer now.

The two products share infrastructure — the Nigerian-law document template library, the e-signature engine, the lawyer review network, and the contract repository — but serve different audiences with different monetisation models. Contractly Connect also functions as a top-of-funnel acquisition channel for Contractly: a sole trader who uses Contractly Connect once to get a lease agreement reviewed is a strong candidate to become a Contractly subscriber once their business has 10+ active contracts to manage.

This document specifies the product requirements for both Contractly (B2B) and Contractly Connect (B2C), with primary depth on Contractly as the core business, and Contractly Connect specified to the depth needed for a founding team to scope an MVP and integration plan.

# 2. Background & Strategic Context

## 2.1 The Core Problem

Nigeria has an estimated 39-41 million MSMEs, and between 2023 and 2024 approximately 7.2 million of them (around 30% of the base) shut down, according to the Nigerian Economic Summit Group. While macroeconomic pressure (inflation, naira devaluation, declining consumer demand) is the dominant driver, poor commercial contract hygiene is a recurring structural contributor: unclear payment terms, missing termination clauses, no dispute resolution mechanism, and verbal or WhatsApp-based agreements that cannot be enforced.

Nigeria's commercial courts are severely backlogged. Cases routinely take 9-12 months or longer to reach trial, according to the Legal 500 Nigeria Litigation Guide. For an SME, a single unresolved commercial dispute can consume a year of management attention and legal spend that the business cannot absorb. Commercial disputes are increasingly escalated into criminal allegations, compounding reputational and financial damage before any judicial resolution occurs.

The pattern observed across multiple sources is consistent: Nigerian SMEs engage lawyers reactively, after a dispute has already occurred, rather than proactively, at the point of contracting. "Most SMEs only seek legal help after a dispute happens. By then, the damage is already done" — this is the founding insight behind Contractly.

## 2.2 Why Now

- CAC automation (2023 Business Facilitation Act): Full digital automation of company registration processes is producing a wave of newly formalised businesses that need contract infrastructure from day one.

- AI-assisted drafting has matured: the cost of building a high-quality, jurisdiction-specific contract drafting assistant has fallen dramatically in the last two years, making a Nigerian-law-aware AI layer commercially viable for the first time.

- AfCFTA cross-border expansion: roughly a quarter of Nigerian MSMEs are pursuing intra-African expansion, which introduces cross-border contracts and multi-jurisdiction compliance that most Nigerian SMEs have no capacity to manage.

- Banking recapitalisation (CBN, 2024): Nigerian banks are restructuring vendor, lending, and counterparty relationships at scale, driving a surge in new contract volume across the private sector that ripples down to SME suppliers and partners.

- Digital trust normalisation: Nigerian SMEs are now comfortable with digital payments (Moniepoint, Paystack) and WhatsApp Business as core operating infrastructure — the behavioural barrier to a digital legal tool is lower than it has ever been.

- The 2025 NBA Lagos Annual Law Conference explicitly identified legaltech, ADR platforms, and contract management automation as strategic priorities for the Nigerian legal sector — signalling a receptive regulatory environment if approached correctly.

## 2.3 Why Existing Solutions Fall Short

| **Category** | **Examples** | **Gap** |
| --- | --- | --- |
| Global CLM tools | DocuSign, Ironclad, SpotDraft | USD pricing, no Nigerian-law templates, enterprise-tier complexity, no understanding of CAMA/CAC/FIRS requirements |
| Nigerian legal research SaaS | LawPavilion | Built for lawyers and law firms, not SME business owners; not a contract workflow tool |
| Nigerian consumer legal apps | PocketLawyers, DIYlaw, mylaw.ng | B2C-facing, individual-focused, unclear recurring revenue model, limited traction beyond Lagos/Abuja |
| Status quo (informal) | Downloaded templates, WhatsApp agreements, ad-hoc lawyer engagement | No system of record, no renewal tracking, structurally defective templates, reactive not proactive |

## 2.4 Asian Analogue: SpotDraft (India)

SpotDraft, founded in 2017, is an AI-driven contract lifecycle management platform that began by serving India's fast-growing tech startup ecosystem and has since expanded to large enterprises (Nomura, HDFC, PhonePe, Unacademy, CRED, Chargebee). As of early 2026, SpotDraft has raised over USD 113 million, processes more than 1 million contracts annually, and serves close to 50,000 monthly active users. Its revenue grew from approximately INR 59.58 crore in FY24 to INR 121.02 crore in FY25 — roughly a 2x year-on-year increase, alongside 173% growth in contract volume.

The core lesson Contractly takes from SpotDraft is the importance of starting with a segment that has high contract velocity relative to legal sophistication — fast-growing, formally registered businesses that generate many contracts but cannot justify a full in-house legal team. The core adaptation is that SpotDraft's product assumes a legal team is the buyer; Contractly's beachhead assumes the business owner or operations lead is the buyer, with no legal team at all.

# 3. Product Vision and Goals

## 3.1 Vision Statement

Every commercial relationship a Nigerian business enters into should be documented, enforceable, and actively managed — not signed once and forgotten until something goes wrong. Contractly turns contracts from static documents into living records that tell a business what is active, what is expiring, what needs renewal, and what it is exposed to at any given moment.

## 3.2 Product Goals (Year 1)

- Become the system of record for commercial contracts for 2,000+ Nigerian SMEs within 18 months of launch.

- Reduce the average time to draft and execute a standard commercial contract from days to under 30 minutes.

- Ensure zero missed contract renewals or expirations for active subscribers through proactive reminders.

- Establish a Nigerian-law contract template library of 50+ validated templates as a defensible content moat.

- Launch Contractly Connect as a B2C lawyer-matching layer that both serves standalone individual/micro-business demand and feeds qualified leads into the Contractly B2B funnel.

## 3.3 Non-Goals (Explicitly Out of Scope for V1)

- Contractly is not a law firm and does not provide legal advice as a primary offering. Human lawyer review is an optional add-on service delivered by vetted, independent, NBA-registered lawyers.

- Contractly does not handle litigation case management, court filings, or dispute representation in V1.

- Contractly does not provide payment escrow or financial services in V1 (no fintech functionality, consistent with the brief's exclusion of Fintech as a vertical).

- Contractly Connect does not employ lawyers directly; it operates a marketplace/matching model, consistent with the Elmetr analogue.

- Multi-jurisdiction template libraries beyond Nigeria are out of scope for V1 (Ghana and other African markets are part of the Year 2-3 roadmap).

# 4. User Personas

## 4.1 Primary Persona — "Adaeze", the SME Operations Lead (Contractly B2B)

| **Attribute** | **Detail** |
| --- | --- |
| **Role** | Operations Manager / Co-founder at a 15-person logistics and import business in Lagos |
| **Company profile** | CAC-registered 2 years ago, 5-50 employees, executes 30-80 contracts per year (vendor agreements, client contracts, NDAs, employment contracts, warehousing leases) |
| **Tools used today** | WhatsApp Business, Moniepoint, Google Drive, Microsoft Word, occasional lawyer engagement |
| **Pain points** | Cannot remember which vendor agreements are still active and which have lapsed Missed a warehouse lease renewal deadline last year, resulting in a rushed and unfavourable re-negotiation Uses a downloaded NDA template that a counterparty's lawyer flagged as legally weak Spends N150,000-N300,000 per ad-hoc lawyer engagement for contract review |
| **Goals** | A single place to see every contract the business has signed, its status, and what is coming up Confidence that contracts are legally sound without paying for a lawyer every time Reminders before things expire, not after |
| **Willingness to pay** | Currently spends N50,000-N500,000 per ad-hoc lawyer engagement. A N8,000-N20,000/month subscription that replaces most of this spend is an easy yes. |

## 4.2 Secondary Persona — "Tunde", the Solo Trader / Micro-Business Owner (Contractly Connect)

| **Attribute** | **Detail** |
| --- | --- |
| **Role** | Freelance interior designer, not yet CAC-registered, working with 3-4 clients per quarter |
| **Tools used today** | WhatsApp, Instagram for business, bank transfers |
| **Pain points** | Just landed his biggest client yet and needs a proper service agreement, but doesn't know a lawyer Doesn't have recurring contract volume to justify a monthly subscription Needs a tenancy agreement reviewed before signing a new studio lease Wants a lawyer he can trust to respond quickly and charge a fair, transparent fee |
| **Goals** | Get matched with a vetted lawyer within 24 hours for a one-off need Know the price upfront before committing Get a usable document (reviewed contract, drafted letter) quickly |
| **Conversion path** | As Tunde's business grows and his contract volume increases (multiple client agreements, employment contracts when he hires his first staff), he becomes a strong candidate to convert from Contractly Connect (pay-per-use) to Contractly (subscription). |

## 4.3 Tertiary Persona — "Barrister Funke", the Independent Lawyer (Supply-side, both products)

A 7-years-qualified Nigerian lawyer in private practice in Lagos, looking for a consistent pipeline of well-scoped, fairly-priced engagements without the overhead of marketing and client acquisition. She is the supply side for both the Contractly Review Network (B2B contract validation) and the Contractly Connect marketplace (B2C lawyer matching). Her incentives: predictable income, clearly scoped work, fast payment, and a reputation system that rewards quality.

# 5. Core Feature Deep-Dive: Contract Lifecycle Status & Renewal Engine

This is the centrepiece of Contractly and the feature most directly tied to the product's wedge: turning contracts from static documents into a living operational record. Every contract in Contractly has a lifecycle status, and the platform proactively surfaces what needs attention before it becomes a problem.

## 5.1 Why This Matters

Research into Nigerian SME contract behaviour surfaced a consistent pattern: contracts are signed and then effectively disappear into email inboxes, WhatsApp chats, or filing cabinets. There is no mechanism that tells a business owner "your warehouse lease expires in 30 days" or "this vendor agreement auto-renewed last month — do you still want it?" This is precisely the kind of operational blind spot that, at scale, contributes to disputes, unfavourable renegotiations, and lapsed protections.

By making contract status (active vs. inactive) and renewal timelines a first-class, always-visible feature — not a buried setting — Contractly delivers value within the first week of use, before a business has even drafted a new contract on the platform. This is critical for adoption: a business can upload its existing contracts (even ones drafted elsewhere) on day one and immediately get value from the status dashboard and renewal reminders, without needing to change how it drafts new contracts yet.

## 5.2 Contract Status Model

Every contract record in Contractly has a status field that drives dashboard placement, reminder logic, and reporting. The core states are:

| **Status** | **Definition** | **System Behaviour** |
| --- | --- | --- |
| **Draft** | Contract created but not yet sent for signature | Appears in 'Drafts' workspace. No reminders active. Editable by all internal collaborators. |
| **Pending Signature** | Sent to one or more parties for e-signature; awaiting completion | Status badge shows outstanding signatories. Automatic follow-up reminder sent to outstanding signatories after 3 days, 7 days. |
| **Active** | Fully executed (all signatures collected) and within its effective date range | Appears in 'Active Contracts'. Renewal/expiry countdown begins. Obligation reminders (payment milestones, deliverables) activate. |
| **Expiring Soon** | Active contract within its configured renewal-alert window (default 60/30/14/7 days before end date) | Surfaces in a dedicated 'Needs Attention' panel on the dashboard. Triggers escalating reminder cadence (see 5.4). Status remains 'Active' underneath but is visually flagged. |
| **Inactive — Expired** | End date has passed with no renewal action taken | Moves to 'Inactive Contracts'. Remains searchable and exportable for audit/history. A final 'lapsed contract' notification is sent. Optional: auto-flag any linked obligations as void. |
| **Inactive — Terminated** | Contract ended before its scheduled end date (termination notice, mutual agreement, breach) | User manually records termination date and reason (free text + category tag). Moves to 'Inactive Contracts'. Termination reason data feeds into Contractly's portfolio analytics (e.g. 'most common termination reason: late payment'). |
| **Renewed** | A new contract record has been created as a renewal/extension of this one | Original contract moves to 'Inactive — Superseded' with a link to the new active record, preserving full version history and lineage. |
| **Archived** | User-initiated removal from active views without deletion | Hidden from default views but fully retrievable. Used for old templates, cancelled drafts, or contracts no longer relevant but kept for record-keeping. |

## 5.3 Required Fields for Lifecycle Tracking

To power the status engine, every contract record (whether drafted in Contractly or uploaded as an existing document) must capture, at minimum:

- Effective Date — when the contract comes into force

- End Date / Term Length — fixed end date, OR a duration (e.g. '12 months from effective date') from which the system calculates the end date

- Renewal Type — one of: Manual Renewal Required, Auto-Renews Unless Cancelled (Evergreen), Fixed Term (No Renewal), One-Time / Project-Based (no end date applicable)

- Notice Period — how many days' notice is contractually required to terminate or decline renewal (used to back-calculate the 'last day to act' reminder)

- Counterparty(ies) — name, contact, and role (client, vendor, employee, partner, landlord, etc.)

- Contract Type / Category — drawn from a standard taxonomy (see Section 6.3) for filtering and reporting

- Contract Value (optional) — monetary value or recurring payment amount, used for portfolio-level exposure reporting

- Owner — the internal team member responsible for this contract relationship

For uploaded existing contracts where this metadata is not readily available, Contractly's AI extraction engine (Section 6.5) attempts to identify these fields automatically from the document text, flags any it cannot confidently determine, and prompts the user to complete them via a short guided form. A contract cannot be marked 'Active' with lifecycle tracking enabled until the minimum required fields (Effective Date, End Date or Term, Renewal Type) are populated — though it can still be stored in 'Draft' or an 'Unclassified' holding state if the user wants to defer this.

## 5.4 Reminder & Renewal Notification Engine

This is the proactive layer that delivers ongoing value and is the primary driver of daily/weekly engagement (and therefore subscription retention).

| **Trigger** | **Default Timing** | **Notification Content ****&**** Channels** |
| --- | --- | --- |
| **Renewal window opens** | 60 days before end date (configurable per contract type) | "[Contract Name] with [Counterparty] expires on [Date] (60 days). Renewal type: [Manual/Auto]. Review now." Sent via in-app notification + email. |
| **Mid reminder** | 30 days before end date | Escalated reminder + WhatsApp message to the contract Owner. Includes one-tap actions: 'Start Renewal', 'Mark as Not Renewing', 'Snooze 7 days'. |
| **Notice period deadline** | Calculated as End Date minus Notice Period (e.g. if a 90-day notice is required for a 12-month lease, this fires at day 275) | High-priority alert: "Today is the last day to give notice on [Contract Name] if you do not wish to renew. After today, the contract will auto-renew / you will be locked in for another term." Sent via WhatsApp + email + SMS for Professional/Enterprise tiers. |
| **Final reminder** | 7 days before end date | Final warning with a direct call-to-action to renew, terminate, or mark as lapsing intentionally. |
| **Expiry / Lapse** | On end date | Contract automatically transitions to 'Inactive - Expired' unless a renewal action was taken. Summary notification sent. Contract remains fully accessible in Inactive Contracts archive. |
| **Obligation milestone** | Per contract-defined schedule (e.g. quarterly payment, deliverable date) | Reminder to the contract Owner ahead of each milestone, with the ability to mark the obligation as fulfilled, creating an audit trail. |

## 5.5 The Renewal Workflow

When a user initiates a renewal (via the 'Start Renewal' action), Contractly:

- Creates a new contract record pre-populated with all data from the expiring contract (parties, clause selections, custom terms).

- Highlights fields that commonly change at renewal (price/value, term length, scope) for quick review and update.

- Allows the user to amend terms before sending for re-signature, or to renew on identical terms with a single click ('Renew As-Is').

- Routes the new contract through the standard signature workflow.

- Upon execution, automatically marks the original contract as 'Inactive - Superseded' and links it to the new record, preserving a complete version history viewable as a timeline.

## 5.6 Dashboard: "Needs Attention" View

The default landing view for any logged-in user is a prioritised list, not a generic dashboard. It surfaces, in order:

- Contracts with a notice-period deadline within the next 7 days (highest priority — red)

- Contracts expiring within 30 days with no renewal action started (amber)

- Contracts pending signature for more than 7 days (amber)

- Upcoming obligation milestones in the next 14 days (blue)

- A summary tile: total active contracts, total inactive contracts, contracts expiring this month, total contract value under active management

*Design principle: a user should be able to open Contractly, see immediately whether anything needs their attention today, and close the app within 30 seconds if nothing does. This is what makes a B2B SaaS tool a daily/weekly habit rather than an occasional-use document store.*

# 6. Full Feature Set — Contractly (B2B)

## 6.1 Feature Overview by Module

| **Module** | **Capabilities** |
| --- | --- |
| **1. Template Library** | Nigerian-law contract templates across categories; clause-level customisation; version control |
| **2. AI-Assisted Drafting** | Guided drafting interface, AI clause suggestions, risk flagging, plain-language explanations |
| **3. Collaboration ****&**** Negotiation** | Shareable links, redlining, comments, internal approval workflows |
| **4. E-Signature** | Nigeria-compliant digital signing, multi-party sequencing, audit trail |
| **5. Contract Repository ****&**** Lifecycle Engine** | Active/Inactive status tracking, renewal reminders, obligation tracking (see Section 5) |
| **6. Lawyer Review Network** | On-demand human validation of AI-drafted or uploaded contracts via the same network powering Contractly Connect |
| **7. WhatsApp Integration** | Notifications, approvals, and quick actions via WhatsApp Business API |
| **8. Reporting ****&**** Analytics** | Portfolio-level contract exposure, renewal calendar, counterparty risk view, team activity |
| **9. Team ****&**** Permissions** | Multi-user accounts, role-based access, approval chains |
| **10. Integrations** | Accounting software (Zoho Books, etc.), CAC registration data, calendar sync |

## 6.2 Module 1 — Nigerian-Law Template Library

The template library is curated and validated by qualified Nigerian lawyers (the same network as the Lawyer Review Network and Contractly Connect) and is the platform's primary content moat. At launch, the library must cover the highest-frequency contract types for the beachhead segment (trade, tech, professional services, construction SMEs in Lagos/Abuja).

### 6.2.1 Launch Template Categories (Minimum 50 templates)

- Commercial agreements: Service Agreements, Supply/Vendor Agreements, Distribution Agreements, Sales Agreements, Consultancy Agreements

- Confidentiality & IP: Non-Disclosure Agreements (mutual and one-way), IP Assignment Agreements

- Employment: Employment Contracts (permanent, fixed-term, probationary), Offer Letters, Independent Contractor Agreements, Termination Letters

- Property & Premises: Tenancy/Lease Agreements (commercial and residential), Sub-lease Agreements

- Corporate & Governance: Partnership Agreements, Shareholder Agreements, Memoranda of Understanding, Board Resolutions

- Finance-adjacent (excluding regulated lending products): Loan Agreements between private parties, Debt Acknowledgement / Promissory Notes, Payment Plan Agreements

- Dispute & Resolution: Settlement Agreements, Mediation Agreements, Demand Letters

### 6.2.2 Template Requirements

- Each template must be validated against current Nigerian statute (CAMA 2020, Labour Act, relevant state-level stamp duty requirements) by a qualified Nigerian lawyer, with a documented review date and reviewer credential on file.

- Each template includes inline guidance text explaining each clause in plain English/Nigerian Pidgin-accessible language (toggleable).

- Each template has a version history; when underlying law changes (e.g. a new Finance Act provision), affected templates are flagged and existing draft contracts using that template receive an update notification.

- Templates support modular clause insertion — e.g. a Service Agreement can optionally include a Confidentiality clause, an Arbitration clause, or a Force Majeure clause from a shared clause library, ensuring consistency across document types.

## 6.3 Contract Category Taxonomy

Every contract (whether drafted from a template or uploaded) is tagged with a category from a standard taxonomy. This taxonomy powers filtering, the dashboard, and reporting, and must be consistent across the platform:

| **Commercial** | **People** | **Property ****&**** Governance** |
| --- | --- | --- |
| Vendor / Supplier | Employment | Lease / Tenancy |
| Client / Customer | Contractor / Freelancer | Partnership / JV |
| Distribution / Reseller | NDA | Shareholder / Governance |
| Loan / Financing (private) | Termination / Settlement | Other / Custom |

## 6.4 Module 2 — AI-Assisted Drafting

- Guided drafting flow: user selects a template, answers a structured questionnaire (parties, key dates, values, special terms), and the AI assembles a complete draft from the validated template + clause library.

- Risk flagging: when a user edits a clause manually (rather than using the guided flow), the AI flags potentially risky language — e.g. missing termination clause, one-sided indemnity, undefined payment terms — with a plain-language explanation of the risk and a suggested alternative.

- Free-text drafting assist: users can describe what they want in natural language ("add a clause that lets either party end this with 30 days' notice") and the AI inserts the appropriate clause from the validated library, never generating novel legal language outside the validated clause set for V1.

- Critical constraint: AI never generates legal language from scratch. All AI output is assembled from lawyer-validated templates and clauses. This is the core mitigation for the unauthorised-practice-of-law regulatory risk identified in the source analysis.

- Every AI-assisted draft carries a visible disclaimer: "This document was generated from lawyer-reviewed templates. For agreements above [configurable threshold, e.g. N5,000,000] or with non-standard terms, we recommend a Lawyer Review."

## 6.5 Module 2b — Existing Contract Upload & Extraction

Because immediate value (the lifecycle dashboard) should not require a business to re-draft contracts it has already signed, Contractly supports bulk upload of existing contracts (PDF, Word, scanned images via OCR).

- AI extraction identifies: contract type, parties, effective date, end date/term, renewal type, key obligations, and governing law clause.

- Extracted data is presented to the user for confirmation/correction before the contract is activated in the lifecycle engine — the system never silently assumes extracted data is correct.

- Contracts with extraction confidence below a configurable threshold are flagged for a 'Quick Review' queue, prompting the user to manually confirm the 3-4 critical lifecycle fields.

- Bulk upload is a guided onboarding step: new users are prompted to upload their 5 most important active contracts in their first session, creating immediate dashboard value.

## 6.6 Module 3 — Collaboration & Negotiation

- Shareable negotiation links: send a contract to a counterparty (who does not need a Contractly account) via a secure link for review, comments, and redlining.

- Side-by-side and inline redlining with change tracking, comment threads per clause.

- Internal approval workflows: configurable approval chains (e.g. 'contracts over N1,000,000 require Finance sign-off before sending').

- Negotiation history: every version of a contract is preserved with timestamps and authorship, viewable as a timeline.

## 6.7 Module 4 — E-Signature

- Multi-party, sequential or parallel signing flows.

- Signature methods compliant with Nigeria's Evidence Act 2011 (electronic signature admissibility) and the Cybercrimes Act 2015 — full audit trail capturing signer identity verification method, IP address, timestamp, and device information.

- Identity verification options appropriate to Nigerian context: OTP via SMS/WhatsApp, BVN-linked verification (optional, via licensed verification partner — Contractly does not store BVN data directly), and email verification as a baseline.

- Signed documents are tamper-sealed (cryptographic hash) and stored with a verifiable certificate of completion.

## 6.8 Module 5 — Contract Repository & Lifecycle Engine

Specified in full in Section 5. Summary of repository capabilities:

- Full-text search across all contracts (including uploaded scanned documents via OCR).

- Filter and sort by: status (Active/Inactive/Draft/etc.), category, counterparty, owner, value, expiry date.

- Counterparty view: see every contract associated with a given counterparty in one place — useful for assessing total relationship exposure with a single vendor or client.

- Export: download individual contracts, or export the full repository index (CSV) for audit or accounting purposes.

## 6.9 Module 6 — Lawyer Review Network

- On-demand paid add-on: submit any contract (AI-drafted, template-based, or uploaded) for review by a vetted Nigerian lawyer.

- Turnaround SLA: standard review within 48 hours; expedited review (additional fee) within 24 hours, mirroring the Elmetr 24-hour matching standard.

- Review output: annotated document with comments, a summary risk assessment (Low/Medium/High), and specific recommended changes.

- This network is shared infrastructure with Contractly Connect (Section 7) — the same vetted lawyer pool serves both B2B contract reviews and B2C one-off legal matching, maximising lawyer utilisation and creating a single supply-side relationship to manage.

## 6.10 Module 7 — WhatsApp Integration

- WhatsApp Business API integration for: renewal/expiry reminders, signature requests and follow-ups, approval requests, lawyer review status updates.

- Quick-action buttons within WhatsApp messages (e.g. 'Renew', 'Snooze', 'View Contract') that deep-link into the web app.

- Rationale: research into Nigerian SME and consumer behaviour consistently shows strong WhatsApp reliance; making WhatsApp a first-class notification channel (not an afterthought) significantly increases the likelihood that renewal reminders are seen and acted upon.

## 6.11 Module 8 — Reporting & Analytics

- Portfolio dashboard: total active contracts, total contract value under management, contracts by category, contracts expiring this month/quarter.

- Renewal calendar: month-by-month view of upcoming renewals across the entire contract portfolio.

- Counterparty risk view: contracts grouped by counterparty, highlighting concentration risk (e.g. '60% of active vendor contract value is with a single supplier').

- Team activity log: who created, edited, sent, or signed which contracts, for accountability and audit.

## 6.12 Module 9 — Team & Permissions

- Multi-user accounts under a single business workspace.

- Role-based access: Admin (full access, billing), Manager (create/edit/send contracts, view all), Member (create/edit own contracts, view assigned), Viewer (read-only).

- Contract ownership assignment — every active contract has a designated internal Owner responsible for renewal decisions, who receives the escalating reminder cadence.

## 6.13 Module 10 — Integrations

- Accounting software (Zoho Books Nigeria, and similar platforms popular with Nigerian SMEs): surface a prompt when an invoice is created for a counterparty with no corresponding active contract on file ("You're invoicing Acme Ltd — do you have a signed agreement with them?").

- Calendar sync (Google Calendar, Outlook): push renewal deadlines and notice-period deadlines as calendar events.

- CAC registration data (where accessible via partnership): identify newly registered businesses for the Section 8 acquisition strategy and pre-fill company details during onboarding.

# 7. Contractly Connect — B2C Lawyer-Matching Marketplace

## 7.1 Concept and Rationale

Contractly Connect is the B2C companion to Contractly, modelled directly on Elmetr (Egypt) — a marketplace that matches individuals and small businesses with vetted, affordable lawyers within a guaranteed turnaround window, originally for one-off legal needs and later expanded into broader administrative/document services. Elmetr's core model: prospective clients describe their legal issue and budget; the platform matches them with a qualified, experienced lawyer; the lawyer originates work at lower acquisition cost than traditional marketing, and the client gets fast, transparently-priced legal help.

Contractly Connect applies this model to the Nigerian market for individuals and micro-businesses (sole traders, freelancers, early-stage founders not yet ready for a subscription) who have an immediate, discrete legal need: reviewing a tenancy agreement before signing, drafting an employment letter for their first hire, getting a demand letter written, or having a one-off contract reviewed.

Strategically, Contractly Connect serves three purposes:

- Standalone revenue: a transaction-fee marketplace business in its own right, serving a much larger addressable population (every Nigerian adult and micro-business, not just formally registered SMEs with contract volume).

- Top-of-funnel for Contractly: a micro-business that uses Connect once for a single contract review is a qualified lead for Contractly once their contract volume grows — Connect captures them early and nurtures the relationship.

- Supply-side leverage: both products draw on the same vetted lawyer network and the same Nigerian-law template library, meaning the marginal cost of adding Connect on top of Contractly's infrastructure is primarily go-to-market, not platform-building.

## 7.2 Core User Flow

- User describes their legal need via a structured intake form (category selection + free-text description) or a guided WhatsApp conversation.

- User indicates their budget (or selects from suggested price bands based on the request type).

- Contractly Connect's matching engine identifies 2-3 suitable lawyers from the vetted network based on: practice area specialisation, current availability, client ratings, and price fit.

- User reviews lawyer profiles (experience, specialisation, rating, price) and selects one, or accepts the top match automatically (faster path).

- Lawyer accepts the engagement and the 24-hour response clock begins (mirroring Elmetr's headline commitment).

- Work is delivered through the platform: document review with comments, a drafted document, or a written legal opinion, depending on the request type.

- Payment is held and released through the platform (escrow-style) upon delivery confirmation by the user, or after a defined auto-release window if the user does not respond.

- User rates the lawyer; rating feeds the matching engine and the lawyer's profile.

## 7.3 Service Categories at Launch

| **Category** | **Examples** | **Typical Turnaround** |
| --- | --- | --- |
| **Contract Review** | Tenancy agreements, employment offers, service agreements, sale agreements before signing | 24-48 hours |
| **Document Drafting** | Employment letters, NDAs, demand letters, partnership MOUs, wills (basic) | 24-72 hours |
| **Legal Q****&****A / Consultation** | "Can my landlord do this?", "Is this clause enforceable?", general guidance calls | Same day (chat) / scheduled call |
| **Dispute Letters** | Pre-litigation demand letters, response letters to disputes | 48-72 hours |
| **Business Formation Support** | Guidance on CAC registration, basic shareholder/partnership agreements for new founders | 48-72 hours |

## 7.4 Pricing Model

- Transparent, fixed-price bands per service category (e.g. Contract Review: N5,000-N15,000 depending on document length and complexity; Document Drafting: N7,000-N25,000; Legal Q&A: N2,000-N5,000 per session).

- Platform takes a commission (target 20-30%, in line with typical marketplace economics and Elmetr's positioning as a high-margin, SaaS-type revenue model on top of an underlying service).

- Lawyers set their own availability and can adjust pricing within platform-defined bands; high-rated lawyers can command premium pricing within a 'Verified Expert' tier.

- Optional rush fee for 12-hour turnaround on Contract Review and Document Drafting.

## 7.5 Lawyer Onboarding & Vetting

- Lawyers must be registered with the Nigerian Bar Association (NBA) and provide proof of current practising licence.

- Initial vetting includes a review of specialisation areas, years of practice, and a sample-work assessment for each practice area they wish to serve.

- Lawyers undergo a brief onboarding to the platform's clause library and template standards, ensuring consistency between AI-assisted drafts (Contractly B2B) and human-drafted work (Contractly Connect).

- Lawyer reputation system: rating (1-5), response time tracking, completion rate, and category-specific performance — all visible to users when selecting a lawyer.

- This vetted network is the same pool that powers the Contractly B2B Lawyer Review Network (Section 6.9) — a single supply-side relationship serves both products.

## 7.6 The Connect-to-Contractly Conversion Path

This is one of the most strategically important mechanics in the combined product and deserves explicit design attention.

- Every Contractly Connect transaction creates a lightweight account for the individual/micro-business, with the delivered document automatically stored in a personal 'My Documents' space — the same underlying repository infrastructure as Contractly's contract repository, but in a single-user, no-subscription mode.

- If a Connect user accumulates 3+ documents in their repository, or if their account shows signals of business growth (e.g. they register a business name, or their documents start referencing employees/multiple clients), Contractly surfaces a contextual prompt: "You now have 3 active agreements. Contractly Business helps you track renewals, get reminders, and manage all your contracts in one place — try it free for 30 days."

- Pricing bridge: Connect users who upgrade to a Contractly Business subscription within 60 days of their first Connect transaction receive a discount equal to their most recent Connect transaction fee, reducing the perceived cost of switching.

- This conversion path directly addresses the 'first 100 customers' problem for Contractly B2B: rather than cold-acquiring SMEs, Contractly Connect provides a continuous stream of warm, pre-qualified leads who have already experienced the platform's document quality and lawyer network.

## 7.7 Key Differences from Contractly (B2B) — Summary Table

| **Dimension** | **Contractly (B2B)** | **Contractly Connect (B2C)** |
| --- | --- | --- |
| **Target user** | Formally registered SMEs, 5-200 employees, recurring contract volume | Individuals, freelancers, sole traders, micro-businesses, one-off needs |
| **Core value prop** | Manage and track all contracts; never miss a renewal | Get a vetted lawyer for a specific need, fast and affordably |
| **Revenue model** | Recurring SaaS subscription (tiered) | Transaction commission on marketplace engagements |
| **Primary interface** | Web app dashboard + WhatsApp notifications | WhatsApp-first intake + web app for document delivery |
| **Lawyer involvement** | Optional add-on review of AI-drafted/uploaded contracts | Core to the product — every engagement involves a human lawyer |
| **Shared infrastructure** |  |  |

Shared infrastructure across both products: Nigerian-law template and clause library; vetted lawyer network; e-signature engine; document repository and storage; identity verification; WhatsApp Business integration.

# 8. Technical Requirements & Architecture Considerations

## 8.1 High-Level Architecture Principles

- Cloud-hosted, multi-tenant SaaS architecture with strict data isolation between business workspaces (Contractly) and individual accounts (Contractly Connect).

- Naira-denominated billing as the default and primary currency throughout; payment processing via a Nigerian payment gateway (e.g. Paystack, Flutterwave) supporting bank transfer, card, and USSD where possible to maximise accessibility.

- Mobile-responsive web application as the primary interface; native mobile apps are a post-MVP consideration once usage patterns validate demand for offline access.

- Data residency: contract data, being sensitive commercial and personal information, should be stored with attention to Nigeria Data Protection Act (NDPA 2023) compliance, including data subject rights, lawful basis for processing, and breach notification obligations.

## 8.2 AI Drafting Engine — Requirements

- The AI drafting engine operates exclusively over a curated, lawyer-validated template and clause library (Section 6.2-6.4). It must not be permitted to generate novel legal clauses outside this library in V1 — this is a hard product constraint, not just a guideline, and should be enforced architecturally (e.g. the AI's output space is constrained to clause-selection and variable-population, not free-text legal drafting).

- Risk-flagging logic (Section 6.4) should run as a rules-based check first (e.g. 'does this contract type have a termination clause?') with AI used to generate plain-language explanations of flagged issues, not to make the underlying determination — for explainability and auditability.

- Extraction engine for uploaded contracts (Section 6.5) requires OCR for scanned documents and a structured-extraction model tuned to identify the lifecycle-critical fields (Section 5.3). Extraction confidence scores must be surfaced to the user; low-confidence extractions route to manual review.

- All AI-generated content is logged with the template/clause version used, for auditability if a legal challenge arises regarding a generated document.

## 8.3 E-Signature & Document Integrity

- Signed documents are sealed with a cryptographic hash at the point of completion; any subsequent modification breaks the seal and is detectable.

- Full audit trail per signature: signer name, email/phone, verification method used, IP address, device/browser metadata, timestamp (with timezone).

- Multi-party sequential and parallel signing flows, with configurable signing order per contract.

- Certificate of completion generated and attached to every fully executed contract, suitable for submission as evidence under the Evidence Act 2011.

## 8.4 Lifecycle Engine — Technical Notes

- The status state machine (Section 5.2) should be implemented as an explicit, auditable state machine — not inferred ad-hoc — so that every status transition is logged with timestamp and triggering event (system-automated vs. user-initiated).

- Reminder scheduling (Section 5.4) requires a reliable job-scheduling system capable of handling per-contract, per-tenant reminder schedules at scale, with retry logic for failed notification delivery (e.g. WhatsApp message failures) and fallback to email/SMS.

- Notice-period deadline calculation must account for Nigerian public holidays and business-day conventions where contractually relevant (configurable per contract).

## 8.5 WhatsApp Business API Integration

- Use the official WhatsApp Business Platform (Cloud API) for all notification and quick-action functionality, to ensure compliance with Meta's policies and avoid the dependency risks of unofficial integrations.

- Template message approval: all recurring notification formats (renewal reminders, signature requests) must be pre-approved as WhatsApp message templates per Meta's requirements — this should be planned into the development timeline, as approval can take days.

- Design the notification layer with channel redundancy from day one (email as the universal fallback) given the dependency risk noted in the original analysis if WhatsApp Business API terms or pricing change.

## 8.6 Security & Compliance Baseline

- Encryption at rest and in transit for all contract documents and personal/business data.

- Role-based access control (Section 6.12) enforced at the API layer, not just the UI.

- NDPA 2023 compliance: documented lawful basis for processing, data subject access/deletion request handling, data breach notification procedures.

- If/when BVN-linked identity verification is integrated (Section 6.7), this must be via a licensed third-party verification provider — Contractly should not directly store or process BVN data.

- Regular security review of the AI drafting constraint (Section 8.2) to ensure the architectural guardrail against free-text legal generation remains intact through model or vendor updates.

# 9. Monetisation Summary

## 9.1 Contractly (B2B) Pricing Tiers

| **Tier** | **Price** | **Includes** |
| --- | --- | --- |
| **Starter** | Free | Up to 3 active contracts in lifecycle tracking; full status dashboard and renewal reminders for those 3; bulk upload of existing contracts (extraction limited to 5 documents); no AI drafting |
| **Growth** | N8,000/mo or N80,000/yr | Up to 30 active contracts in lifecycle tracking; full AI-assisted drafting from template library; e-signature; WhatsApp reminders; single user |
| **Professional** | N20,000/mo or N200,000/yr | Unlimited active contracts; everything in Growth; 3 Lawyer Review credits/month; up to 5 team seats with role-based permissions; accounting integration |
| **Enterprise** | Custom | Unlimited contracts and seats; custom template additions; dedicated account manager; API access; SLA-backed support |

Target blended ARPU: N12,000-N15,000/month. At 2,000 paying subscribers, this represents approximately N24-30 million in monthly recurring revenue (roughly USD 16,000-20,000/month at indicative exchange rates), reaching profitability at the operating-cost levels typical of a lean Nigerian SaaS team.

## 9.2 Contractly Connect (B2C) Pricing

- Commission-based: 20-30% of each transaction value, charged to the lawyer (industry-standard marketplace convention) or split between client and lawyer depending on category.

- Indicative transaction values: Contract Review N5,000-N15,000; Document Drafting N7,000-N25,000; Legal Q&A N2,000-N5,000; Dispute Letters N10,000-N30,000.

- Optional rush-fee surcharge (12-hour turnaround) as an additional revenue line, split between platform and lawyer.

## 9.3 Combined Unit Economics Logic

The combined product's customer acquisition cost (CAC) for Contractly B2B should be evaluated net of the Connect-to-Contractly conversion pathway (Section 7.6). A portion of Connect's marketplace revenue effectively subsidises B2B acquisition by delivering warm, pre-qualified leads at a marginal cost close to zero, since the underlying infrastructure (templates, lawyer network, repository) is shared. This blended CAC should be modelled explicitly once early conversion-rate data is available, and is one of the key metrics to track from month one (see Section 11).

# 10. Go-To-Market Strategy & Roadmap

## 10.1 Beachhead Strategy (First 100 Contractly B2B Customers)

- Partner with Moniepoint's SME ecosystem (reported 5 million+ business owners) to position Contractly as a value-add legal management tool within their business suite.

- Direct presence at Lagos Startup Expo, Startup Grind Lagos, and similar ecosystem events for direct access to recently registered, fast-growing businesses.

- CAC new-registration partnership: offer newly registered businesses a 3-month free Contractly Growth trial as part of their post-registration journey, similar to how banks offer new business accounts.

- Accounting software integration (Section 6.13) as a contextual acquisition trigger: 'You just created an invoice for Acme Ltd — do you have a signed agreement with them?'

- Lawyer referral network: recruit 20-30 Nigerian lawyers (drawn from the same vetted network as Contractly Connect) as affiliate partners who recommend Contractly to their SME clients, earning a commission on conversions.

- Contractly Connect as a continuous lead pipeline (Section 7.6) — operational from month one if both products are built in parallel, or phased in once Connect reaches initial traction if sequenced.

## 10.2 Sequencing Options

Two sequencing approaches should be evaluated by the founding team based on available resources:

### Option A — Contractly B2B First, Connect as Phase 2

- Pros: Concentrates initial engineering effort on the core lifecycle engine and template library — the primary defensible asset. Allows the B2B value proposition to be validated before adding marketplace complexity.

- Cons: Loses the warm-lead generation benefit of Connect during the critical early acquisition phase; B2B beachhead strategy (Section 10.1) must rely entirely on direct channels initially.

### Option B — Parallel Build, Connect Launches Within 60-90 Days of Contractly

- Pros: Connect can begin generating transaction revenue and warm B2B leads earlier; the shared lawyer network and template library mean Connect's incremental build cost is primarily the matching engine and marketplace UX, not new core infrastructure.

- Cons: Splits early engineering and operational (lawyer recruitment) focus across two products before either has strong traction.

*Recommendation: Build the shared infrastructure (template library, lifecycle engine, e-signature, lawyer network) as the Phase 1 foundation regardless of sequencing choice, since both products depend on it. Then prioritise whichever front-end (B2B dashboard or Connect marketplace) the founding team**'**s go-to-market relationships make easiest to launch first. If a co-founder with existing lawyer-network relationships is on the team, Connect may be faster to first transaction than B2B is to first subscription.*

## 10.3 Indicative Roadmap

| **Phase** | **Scope** |
| --- | --- |
| **Phase 0 (Months 0-2)** | Lawyer network recruitment (10-15 lawyers); curate and validate first 20 Nigerian-law templates across the highest-frequency categories; design the lifecycle status state machine and reminder logic; technical architecture setup |
| **Phase 1 (Months 2-5)** | MVP build: contract repository with Active/Inactive lifecycle tracking and renewal reminders (Section 5) as the flagship feature; bulk upload + AI extraction for existing contracts; basic guided drafting from initial 20-template library; e-signature; WhatsApp notification integration |
| **Phase 2 (Months 5-7)** | Launch Contractly B2B beachhead (Section 10.1); expand template library to 50+; launch Lawyer Review Network as paid add-on; team/permissions module; first accounting integration |
| **Phase 3 (Months 6-9, may overlap Phase 2)** | Launch Contractly Connect MVP using shared lawyer network and template library; build matching engine and marketplace UX; implement Connect-to-Contractly conversion prompts (Section 7.6) |
| **Phase 4 (Months 9-12)** | Reporting & analytics module (portfolio dashboard, counterparty risk view); collaboration/redlining for negotiation; CAC partnership integration if secured; refine reminder cadence based on engagement data |
| **Phase 5 (Year 2)** | Ghana market entry (template library localisation for Ghanaian law, similar SME profile); native mobile app evaluation based on Year 1 usage data; expanded AI drafting categories |

# 11. Success Metrics & KPIs

## 11.1 North Star Metrics

- Contractly B2B: Number of contracts under active lifecycle management across all subscribers (this is the metric that most directly reflects the product's core value — businesses trusting Contractly as their system of record).

- Contractly Connect: Number of completed marketplace transactions per month, and the Connect-to-Contractly conversion rate (Section 7.6).

## 11.2 Supporting Metrics by Module

| **Module** | **Metric** | **Target (18-month horizon)** |
| --- | --- | --- |
| **Lifecycle Engine** | % of active contracts that receive a renewal action (renew/terminate/snooze) before their notice-period deadline | greater than 90% — i.e. near-zero 'silent lapses' |
| **Onboarding** | % of new subscribers who complete bulk upload of 3+ existing contracts in their first session | greater than 60% |
| **AI Drafting** | % of new contracts created via guided drafting vs. uploaded externally | Increasing trend over time, indicating workflow adoption |
| **Subscription** | Paying subscribers; monthly churn rate; blended ARPU | 2,000 paying subscribers by month 18; churn under 5%/month; ARPU N12,000-N15,000 |
| **Lawyer Network** | Active lawyers on the network; average response time vs. SLA; lawyer satisfaction/retention | 30+ active lawyers; greater than 90% within-SLA response |
| **Connect Marketplace** | Monthly completed transactions; repeat usage rate; Connect-to-Contractly conversion rate | Conversion rate of 5-10% within 60 days of first transaction as an early target to validate the funnel |
| **Template Library** | Number of validated templates; number requiring update due to legal changes | 50+ templates at launch, all reviewed within the prior 12 months |

# 12. Key Risks & Mitigations

| **Risk** | **Description** | **Mitigation** |
| --- | --- | --- |
| **Unauthorised practice of law (NBA)** | The NBA could view AI-assisted contract drafting as practising law without a licence, particularly as the AI drafting feature scales | Architectural constraint restricting AI to lawyer-validated template/clause assembly (Section 8.2); position product as 'document automation' not 'legal advice'; proactive NBA engagement; lawyer-in-the-loop for material contracts |
| **SME churn / failure rate** | Nigerian SMEs have a high closure rate (around 30% over 2023-24); subscriber churn could be structurally high regardless of product quality | Annual prepay discounts; deepen integration stickiness via accounting software connections; prioritise businesses with 2+ years of operating history in beachhead targeting |
| **AI reliability in Nigerian legal context** | General-purpose AI models may not reliably reflect Nigerian-specific legal nuance | All template/clause content authored and validated by qualified Nigerian lawyers; AI constrained to assembly, not generation (Section 8.2); periodic legal review cycle |
| **WhatsApp Business API dependency** | Core notification channel depends on Meta's platform terms and pricing | Email as universal fallback channel from day one (Section 8.5); avoid building any lifecycle-critical function exclusively on WhatsApp |
| **Lawyer supply/quality consistency (Connect)** | Marketplace quality depends on a consistent, responsive lawyer pool; early-stage networks can be thin | Shared network with B2B Lawyer Review (Section 6.9) increases utilisation and lawyer earnings, improving retention; reputation system (Section 7.5) surfaces quality signals |
| **Data protection compliance (NDPA 2023)** | Contract data is sensitive commercial and personal information subject to Nigerian data protection law | Compliance baseline built into architecture from Phase 0 (Section 8.6); third-party identity verification for any BVN-linked features |

# 13. Appendix — Open Questions for Founding Team

- Sequencing decision (Section 10.2): build Contractly B2B and Contractly Connect in parallel, or sequence one after the other? This depends heavily on the founding team's existing relationships (lawyer network access vs. SME ecosystem access).

- BVN-linked identity verification (Section 6.7): is this a launch requirement, or can email/OTP verification suffice for V1 e-signature compliance while a licensed verification partner is evaluated?

- Threshold for 'Lawyer Review recommended' disclaimer (Section 6.4): what contract value should trigger this recommendation by default, and should it be configurable per business?

- Initial template category prioritisation (Section 6.2.1): given the beachhead segment (trade, tech, professional services, construction SMEs in Lagos/Abuja), which of the listed categories should be in the first 20 templates vs. the remaining 30 for the 50-template launch target?

- CAC data partnership (Section 6.13, 10.1): has initial outreach to the Corporate Affairs Commission been made, and what is the realistic timeline for such a partnership versus proceeding without it?

- Ghana expansion timing (Phase 5): should legal template localisation work for Ghana begin during Year 1 in parallel with Nigerian operations, or strictly sequenced after Nigerian product-market fit is demonstrated?

Page  of