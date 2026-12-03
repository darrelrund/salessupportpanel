-- CreateEnum
CREATE TYPE "RfqStatus" AS ENUM ('NEW', 'ACCEPTED', 'QUOTED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DocumentType" ADD VALUE 'CREDIT_LIMIT';
ALTER TYPE "DocumentType" ADD VALUE 'CUSTOMER_REGISTRATION';
ALTER TYPE "DocumentType" ADD VALUE 'PURCHASE_ORDER';

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'FINANCE';

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "archivedById" TEXT,
ADD COLUMN     "currentStepSince" TIMESTAMP(3),
ADD COLUMN     "sendNote" TEXT,
ADD COLUMN     "sentAt" TIMESTAMP(3),
ADD COLUMN     "sentById" TEXT;

-- CreateTable
CREATE TABLE "QuotationRequest" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" "RfqStatus" NOT NULL DEFAULT 'NEW',
    "data" JSONB NOT NULL,
    "customerId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "assignedToId" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "quotationId" TEXT,
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuotationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuotationRequest_number_key" ON "QuotationRequest"("number");

-- CreateIndex
CREATE UNIQUE INDEX "QuotationRequest_quotationId_key" ON "QuotationRequest"("quotationId");

-- CreateIndex
CREATE INDEX "QuotationRequest_status_idx" ON "QuotationRequest"("status");

-- CreateIndex
CREATE INDEX "QuotationRequest_customerId_idx" ON "QuotationRequest"("customerId");

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Document" ADD CONSTRAINT "Document_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationRequest" ADD CONSTRAINT "QuotationRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationRequest" ADD CONSTRAINT "QuotationRequest_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationRequest" ADD CONSTRAINT "QuotationRequest_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill waktu SLA untuk dokumen yang sudah ada.
UPDATE "Document" SET "currentStepSince" = "updatedAt" WHERE "status" = 'IN_REVIEW' AND "currentStepSince" IS NULL;
UPDATE "Document" d SET "approvedAt" = a."createdAt"
FROM (
  SELECT "documentId", MAX("createdAt") AS "createdAt" FROM "ApprovalRecord" WHERE "action" = 'APPROVE' GROUP BY "documentId"
) a
WHERE d."id" = a."documentId" AND d."status" = 'APPROVED' AND d."approvedAt" IS NULL;
