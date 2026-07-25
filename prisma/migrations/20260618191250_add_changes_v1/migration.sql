-- AlterTable
ALTER TABLE "Robot" ADD COLUMN     "decommissionedAt" TIMESTAMP(3),
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "fcmToken" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;
