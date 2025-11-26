-- Ensure new enum values exist before using them as defaults
ALTER TYPE "public"."NotificationStatus" ADD VALUE IF NOT EXISTS 'UNREAD';
ALTER TYPE "public"."NotificationType" ADD VALUE IF NOT EXISTS 'SYSTEM';

-- Update defaults to use new enum values
DO $$
BEGIN
  PERFORM 1
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name = 'notifications';

  IF FOUND THEN
    ALTER TABLE "public"."notifications"
      ALTER COLUMN "status" SET DEFAULT 'UNREAD',
      ALTER COLUMN "type" SET DEFAULT 'SYSTEM';
  END IF;
END $$;
