-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DocumentType" ADD VALUE 'PARCEL_LIST';
ALTER TYPE "DocumentType" ADD VALUE 'MINMAX_MONITORING';
ALTER TYPE "DocumentType" ADD VALUE 'GOODS_REQUEST';
ALTER TYPE "DocumentType" ADD VALUE 'MINMAX_STOCK_REQUEST';
ALTER TYPE "DocumentType" ADD VALUE 'STOCK_MOVEMENT';
ALTER TYPE "DocumentType" ADD VALUE 'TECH_SUPPORT';
ALTER TYPE "DocumentType" ADD VALUE 'TRIAL_REPORT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'PPIC';
ALTER TYPE "Role" ADD VALUE 'SUPPLY_CHAIN';
ALTER TYPE "Role" ADD VALUE 'FAT';
ALTER TYPE "Role" ADD VALUE 'SR_FTE';
ALTER TYPE "Role" ADD VALUE 'FTE';
ALTER TYPE "Role" ADD VALUE 'DEPUTY';

