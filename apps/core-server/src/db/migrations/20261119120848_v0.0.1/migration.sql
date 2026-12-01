DROP POLICY "org_isolation" ON "core"."logistics_webhook_endpoints";--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" DROP CONSTRAINT "logistics_provider_accounts_VbZMjJvgOEWH_fkey";--> statement-breakpoint
DROP TABLE "core"."logistics_webhook_endpoints";--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" DROP COLUMN "webhook_endpoint_id";--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ALTER COLUMN "webhook_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD CONSTRAINT "uq_logistics_provider_accounts_org_provider_webhook_code" UNIQUE("organization_id","provider_code","webhook_code");