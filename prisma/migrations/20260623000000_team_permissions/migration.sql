-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('ADMIN', 'MANAGER', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "ContractAccessLevel" AS ENUM ('ASSIGNEE', 'VIEWER');

-- AlterTable workspace_members: migrate role TEXT → MemberRole enum
ALTER TABLE "workspace_members" ADD COLUMN "role_new" "MemberRole" NOT NULL DEFAULT 'MEMBER';
UPDATE "workspace_members" SET "role_new" =
  CASE WHEN "role" = 'admin' THEN 'ADMIN'::"MemberRole" ELSE 'MEMBER'::"MemberRole" END;
ALTER TABLE "workspace_members" DROP COLUMN "role";
ALTER TABLE "workspace_members" RENAME COLUMN "role_new" TO "role";

-- AlterTable workspace_members: add categoryScope
ALTER TABLE "workspace_members" ADD COLUMN "category_scope" "ContractCategory";

-- AlterTable workspace_invitations: add role + categoryScope
ALTER TABLE "workspace_invitations" ADD COLUMN "role" "MemberRole" NOT NULL DEFAULT 'MEMBER';
ALTER TABLE "workspace_invitations" ADD COLUMN "category_scope" "ContractCategory";

-- CreateTable contract_participants
CREATE TABLE "contract_participants" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "access_level" "ContractAccessLevel" NOT NULL,
    "added_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_participants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contract_participants_contract_id_member_id_key"
  ON "contract_participants"("contract_id", "member_id");

-- CreateIndex
CREATE INDEX "contract_participants_contract_id_idx" ON "contract_participants"("contract_id");

-- CreateIndex
CREATE INDEX "contract_participants_member_id_idx" ON "contract_participants"("member_id");

-- AddForeignKey
ALTER TABLE "contract_participants" ADD CONSTRAINT "contract_participants_contract_id_fkey"
  FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_participants" ADD CONSTRAINT "contract_participants_member_id_fkey"
  FOREIGN KEY ("member_id") REFERENCES "workspace_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_participants" ADD CONSTRAINT "contract_participants_added_by_id_fkey"
  FOREIGN KEY ("added_by_id") REFERENCES "workspace_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
