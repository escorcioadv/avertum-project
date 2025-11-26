DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'SubscriptionStatus'
      AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'OVERDUE', 'SUSPENDED', 'CANCELLED');
  END IF;
END $$;

ALTER TYPE "public"."SubscriptionStatus" ADD VALUE IF NOT EXISTS 'PENDING';
