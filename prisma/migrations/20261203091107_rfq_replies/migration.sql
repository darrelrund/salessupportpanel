-- CreateTable
CREATE TABLE "RfqReply" (
    "id" TEXT NOT NULL,
    "rfqId" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sentById" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RfqReply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RfqReply_rfqId_idx" ON "RfqReply"("rfqId");

-- AddForeignKey
ALTER TABLE "RfqReply" ADD CONSTRAINT "RfqReply_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "QuotationRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RfqReply" ADD CONSTRAINT "RfqReply_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
