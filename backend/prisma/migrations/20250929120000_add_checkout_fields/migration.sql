-- CreateEnum (idempotent)
DO $$
BEGIN
  CREATE TYPE "public"."TenantPersonType" AS ENUM ('PF', 'PJ');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "public"."BillingCycle" AS ENUM ('MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "public"."SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'OVERDUE', 'SUSPENDED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "public"."PaymentMethod" AS ENUM ('CREDIT_CARD', 'BOLETO', 'PIX', 'UNDEFINED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "public"."tenants"
  ADD COLUMN IF NOT EXISTS "operationalEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "personType" "public"."TenantPersonType",
  ADD COLUMN IF NOT EXISTS "timezone" TEXT,
  ADD COLUMN IF NOT EXISTS "locale" TEXT,
  ADD COLUMN IF NOT EXISTS "billingCycle" "public"."BillingCycle",
  ADD COLUMN IF NOT EXISTS "preferredPaymentMethod" "public"."PaymentMethod",
  ADD COLUMN IF NOT EXISTS "subscriptionId" TEXT,
  ADD COLUMN IF NOT EXISTS "subscriptionStatus" "public"."SubscriptionStatus" DEFAULT 'TRIAL',
  ADD COLUMN IF NOT EXISTS "asaasCustomerId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "tenants_subscriptionId_key" ON "public"."tenants" ("subscriptionId");
CREATE UNIQUE INDEX IF NOT EXISTS "tenants_asaasCustomerId_key" ON "public"."tenants" ("asaasCustomerId");
