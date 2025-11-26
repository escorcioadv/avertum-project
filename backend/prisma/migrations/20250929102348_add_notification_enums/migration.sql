-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "public"."NotificationStatus" ADD VALUE IF NOT EXISTS 'UNREAD';
ALTER TYPE "public"."NotificationStatus" ADD VALUE IF NOT EXISTS 'READ';
ALTER TYPE "public"."NotificationStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'SYSTEM';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'COMPLAINT_UPDATE';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'DOCUMENT_READY';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'NPS_RESPONSE';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'EDUCATION_REMINDER';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'PAYMENT_REMINDER';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'SECURITY_ALERT';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'USER_MENTION';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'DEADLINE_REMINDER';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'MAINTENANCE';

-- CreateTable
CREATE TABLE "public"."notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" "public"."NotificationType" NOT NULL DEFAULT 'COMPLAINT_CREATED',
    "status" "public"."NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "priority" "public"."Priority" NOT NULL DEFAULT 'MEDIA',
    "data" JSONB,
    "actionUrl" TEXT,
    "expiresAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_tenantId_idx" ON "public"."notifications"("tenantId");

-- CreateIndex
CREATE INDEX "notifications_userId_idx" ON "public"."notifications"("userId");

-- CreateIndex
CREATE INDEX "notifications_status_idx" ON "public"."notifications"("status");

-- CreateIndex
CREATE INDEX "notifications_type_idx" ON "public"."notifications"("type");

-- CreateIndex
CREATE INDEX "notifications_createdAt_idx" ON "public"."notifications"("createdAt");

-- AddForeignKey
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
