ALTER TABLE "core"."logistics_provider_accounts" DROP COLUMN "webhook_token";--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" DROP COLUMN "webhook_verified_at";--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" DROP COLUMN "last_webhook_at";--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ALTER COLUMN "webhook_endpoint_id" SET NOT NULL;