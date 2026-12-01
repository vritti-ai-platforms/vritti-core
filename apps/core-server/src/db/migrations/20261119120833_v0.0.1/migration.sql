ALTER TABLE "core"."logistics_provider_accounts" ADD COLUMN "webhook_code" varchar(64);--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD COLUMN "webhook_verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD COLUMN "last_webhook_at" timestamp;