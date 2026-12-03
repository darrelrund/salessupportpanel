-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'CCO';
ALTER TYPE "Role" ADD VALUE 'CEO';

-- DropIndex
DROP INDEX "Document_type_status_currentStep_idx";

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "chain" "Role"[] DEFAULT ARRAY[]::"Role"[],
ADD COLUMN     "currentRole" "Role";

-- CreateIndex
CREATE INDEX "Document_status_currentRole_idx" ON "Document"("status", "currentRole");


-- Backfill: SPH yang dibuat sebelum migrasi ini memakai alur lama yang statis (SSS -> LEADER_BISNIS).
-- Dokumen tersebut tetap memakai alur lama agar tidak berubah di tengah jalan.
UPDATE "Document"
SET "chain" = ARRAY['SSS', 'LEADER_BISNIS']::"Role"[]
WHERE "type" = 'SPH' AND "status" <> 'DRAFT';

UPDATE "Document"
SET "currentRole" = "chain"["currentStep" + 1]
WHERE "status" = 'IN_REVIEW';
