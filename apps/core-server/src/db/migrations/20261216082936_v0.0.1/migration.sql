DROP POLICY "org_isolation" ON "core"."logistics_provider_accounts";--> statement-breakpoint
DROP POLICY "org_isolation" ON "core"."logistics_provider_assignments";--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_assignments" DROP CONSTRAINT "logistics_provider_assignments_account_provider_fkey";--> statement-breakpoint
DROP TABLE "core"."logistics_provider_accounts";--> statement-breakpoint
DROP TABLE "core"."logistics_provider_assignments";--> statement-breakpoint
DROP TYPE "core"."logistics_account_mode";--> statement-breakpoint
DROP TYPE "core"."logistics_pricing_basis";