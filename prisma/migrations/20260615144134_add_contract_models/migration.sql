-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('DRAFT', 'PENDING_SIGNATURE', 'ACTIVE', 'INACTIVE_EXPIRED', 'INACTIVE_TERMINATED', 'INACTIVE_SUPERSEDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ContractCategory" AS ENUM ('VENDOR_SUPPLIER', 'CLIENT_CUSTOMER', 'DISTRIBUTION_RESELLER', 'LOAN_FINANCING', 'EMPLOYMENT', 'CONTRACTOR_FREELANCER', 'NDA', 'TERMINATION_SETTLEMENT', 'LEASE_TENANCY', 'PARTNERSHIP_JV', 'SHAREHOLDER_GOVERNANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "RenewalType" AS ENUM ('MANUAL', 'AUTO_EVERGREEN', 'FIXED_TERM', 'ONE_TIME');

-- CreateEnum
CREATE TYPE "CounterpartyRole" AS ENUM ('CLIENT', 'VENDOR', 'EMPLOYEE', 'CONTRACTOR', 'LANDLORD', 'PARTNER', 'OTHER');

-- CreateTable
CREATE TABLE "counterparties" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact_info" TEXT,
    "role" "CounterpartyRole" NOT NULL,

    CONSTRAINT "counterparties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contracts" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "ContractCategory" NOT NULL,
    "counterparty_id" TEXT NOT NULL,
    "status" "ContractStatus" NOT NULL DEFAULT 'DRAFT',
    "effective_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3),
    "term_length_months" INTEGER,
    "renewal_type" "RenewalType" NOT NULL,
    "notice_period_days" INTEGER NOT NULL DEFAULT 30,
    "contract_value_kobo" INTEGER,
    "file_url" TEXT,
    "owner_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "status_events" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "from_status" "ContractStatus",
    "to_status" "ContractStatus" NOT NULL,
    "triggered_by" TEXT NOT NULL,
    "triggered_by_user_id" TEXT,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "counterparties_workspace_id_idx" ON "counterparties"("workspace_id");

-- CreateIndex
CREATE INDEX "contracts_workspace_id_idx" ON "contracts"("workspace_id");

-- CreateIndex
CREATE INDEX "contracts_status_idx" ON "contracts"("status");

-- CreateIndex
CREATE INDEX "status_events_contract_id_idx" ON "status_events"("contract_id");

-- AddForeignKey
ALTER TABLE "counterparties" ADD CONSTRAINT "counterparties_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "counterparties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "workspace_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_events" ADD CONSTRAINT "status_events_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
