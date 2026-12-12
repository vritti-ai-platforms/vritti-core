CREATE TYPE "core"."logistics_pricing_basis" AS ENUM('PER_PACKAGE', 'TOTAL_WEIGHT');--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD COLUMN "pricing_basis" "core"."logistics_pricing_basis" DEFAULT 'PER_PACKAGE'::"core"."logistics_pricing_basis" NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD COLUMN "volumetric_divisor" integer DEFAULT 5000 NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD COLUMN "multi_package_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD CONSTRAINT "logistics_provider_accounts_volumetric_divisor_chk" CHECK ("volumetric_divisor" > 0);