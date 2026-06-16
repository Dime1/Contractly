-- CreateEnum
CREATE TYPE "ReminderType" AS ENUM ('DAYS_60', 'DAYS_30', 'DAYS_7', 'NOTICE_PERIOD');

-- CreateTable
CREATE TABLE "reminders" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "reminder_type" "ReminderType" NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "reminders_contract_id_reminder_type_key" ON "reminders"("contract_id", "reminder_type");

-- CreateIndex
CREATE INDEX "reminders_contract_id_idx" ON "reminders"("contract_id");

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
