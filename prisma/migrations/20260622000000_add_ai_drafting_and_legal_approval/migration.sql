-- CreateEnum
CREATE TYPE "DraftingStartingPoint" AS ENUM ('SYSTEM_TEMPLATE', 'USER_TEMPLATE', 'AI_GENERATED');

-- CreateEnum
CREATE TYPE "LegalApprovalStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'APPROVED');

-- CreateEnum
CREATE TYPE "OverrideStatus" AS ENUM ('PENDING', 'APPROVED', 'DENIED');

-- AlterTable: WorkspaceMember
ALTER TABLE "workspace_members" ADD COLUMN "can_approve_legal" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: Contract
ALTER TABLE "contracts"
  ADD COLUMN "starting_point" "DraftingStartingPoint" NOT NULL DEFAULT 'AI_GENERATED',
  ADD COLUMN "system_template_id" TEXT,
  ADD COLUMN "legal_approval_status" "LegalApprovalStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN "legal_approver_id" TEXT,
  ADD COLUMN "legal_approved_at" TIMESTAMP(3);

-- CreateTable: contract_sections
CREATE TABLE "contract_sections" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contract_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable: system_templates
CREATE TABLE "system_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "ContractCategory" NOT NULL,
    "sections" JSONB NOT NULL,

    CONSTRAINT "system_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable: workflow_rules
CREATE TABLE "workflow_rules" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "category" "ContractCategory" NOT NULL,
    "requires_legal_approval" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "workflow_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable: legal_override_requests
CREATE TABLE "legal_override_requests" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "requested_by_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "OverrideStatus" NOT NULL DEFAULT 'PENDING',
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_override_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contract_sections_contract_id_idx" ON "contract_sections"("contract_id");

-- CreateIndex
CREATE UNIQUE INDEX "system_templates_category_key" ON "system_templates"("category");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_rules_workspace_id_category_key" ON "workflow_rules"("workspace_id", "category");

-- CreateIndex
CREATE INDEX "workflow_rules_workspace_id_idx" ON "workflow_rules"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "legal_override_requests_contract_id_key" ON "legal_override_requests"("contract_id");

-- CreateIndex
CREATE INDEX "legal_override_requests_contract_id_idx" ON "legal_override_requests"("contract_id");

-- AddForeignKey: contract_sections -> contracts
ALTER TABLE "contract_sections"
  ADD CONSTRAINT "contract_sections_contract_id_fkey"
  FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: workflow_rules -> workspaces
ALTER TABLE "workflow_rules"
  ADD CONSTRAINT "workflow_rules_workspace_id_fkey"
  FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: contracts -> workspace_members (legal_approver_id)
ALTER TABLE "contracts"
  ADD CONSTRAINT "contracts_legal_approver_id_fkey"
  FOREIGN KEY ("legal_approver_id") REFERENCES "workspace_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: legal_override_requests -> contracts
ALTER TABLE "legal_override_requests"
  ADD CONSTRAINT "legal_override_requests_contract_id_fkey"
  FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: legal_override_requests -> workspace_members (requested_by_id)
ALTER TABLE "legal_override_requests"
  ADD CONSTRAINT "legal_override_requests_requested_by_id_fkey"
  FOREIGN KEY ("requested_by_id") REFERENCES "workspace_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey: legal_override_requests -> workspace_members (reviewed_by_id)
ALTER TABLE "legal_override_requests"
  ADD CONSTRAINT "legal_override_requests_reviewed_by_id_fkey"
  FOREIGN KEY ("reviewed_by_id") REFERENCES "workspace_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
