ALTER TABLE "contracts" ADD COLUMN IF NOT EXISTS "renewed_from_id" TEXT;
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_renewed_from_id_fkey"
  FOREIGN KEY ("renewed_from_id") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "contracts_renewed_from_id_idx" ON "contracts"("renewed_from_id");
