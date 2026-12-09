-- AlterTable
ALTER TABLE "QuotationRequest" ADD COLUMN     "registrationId" TEXT,
ALTER COLUMN "customerId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "QuotationRequest_registrationId_key" ON "QuotationRequest"("registrationId");

-- AddForeignKey
ALTER TABLE "QuotationRequest" ADD CONSTRAINT "QuotationRequest_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;

