DROP POLICY "org_isolation" ON "core"."payment_gateway_configs";--> statement-breakpoint
DROP POLICY "org_isolation" ON "core"."payout_accounts";--> statement-breakpoint
DROP POLICY "org_isolation" ON "core"."payout_channels";--> statement-breakpoint
DROP POLICY "org_isolation" ON "core"."payout_channel_bank_accounts";--> statement-breakpoint
ALTER TABLE "core"."payout_accounts" DROP CONSTRAINT "payout_accounts_config_gateway_fkey";--> statement-breakpoint
ALTER TABLE "core"."payout_channels" DROP CONSTRAINT "payout_channels_channel_bank_fkey";--> statement-breakpoint
ALTER TABLE "core"."payout_channels" DROP CONSTRAINT "payout_channels_account_bank_fkey";--> statement-breakpoint
DROP TABLE "core"."payment_gateway_configs";--> statement-breakpoint
DROP TABLE "core"."payout_accounts";--> statement-breakpoint
DROP TABLE "core"."payout_channels";--> statement-breakpoint
DROP TABLE "core"."payout_channel_bank_accounts";--> statement-breakpoint
DROP TYPE "core"."payment_channel";--> statement-breakpoint
DROP TYPE "core"."payment_checkout_mode";--> statement-breakpoint
DROP TYPE "core"."payment_gateway_config_kind";