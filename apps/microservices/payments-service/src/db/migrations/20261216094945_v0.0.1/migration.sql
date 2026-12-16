CREATE TYPE "payments"."payment_checkout_mode" AS ENUM('HOSTED', 'MODAL');--> statement-breakpoint
CREATE TYPE "payments"."payment_gateway_config_kind" AS ENUM('PLATFORM', 'ORG');--> statement-breakpoint
CREATE TABLE "payments"."payment_gateway_configs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid,
	"kind" "payments"."payment_gateway_config_kind" NOT NULL,
	"gateway_code" varchar(100) NOT NULL,
	"key_id" varchar(255) NOT NULL,
	"credentials" text NOT NULL,
	"webhook_secret" text,
	"gateway_account_id" varchar(100) NOT NULL,
	"platform_fee_bps" integer DEFAULT 0 NOT NULL,
	"logo_light_url" varchar(1000),
	"logo_dark_url" varchar(1000),
	"checkout_mode" "payments"."payment_checkout_mode" DEFAULT 'HOSTED'::"payments"."payment_checkout_mode" NOT NULL,
	"verified_at" timestamp,
	"webhook_verified_at" timestamp,
	"last_webhook_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_payment_gateway_configs_org_gateway" UNIQUE NULLS NOT DISTINCT("organization_id","gateway_code"),
	CONSTRAINT "uq_payment_gateway_configs_id_gateway" UNIQUE("id","gateway_code"),
	CONSTRAINT "payment_gateway_configs_gateway_code_chk" CHECK ("gateway_code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "payment_gateway_configs_kind_org_chk" CHECK (("kind" = 'PLATFORM' AND "organization_id" IS NULL) OR ("kind" = 'ORG' AND "organization_id" IS NOT NULL)),
	CONSTRAINT "payment_gateway_configs_fee_bps_chk" CHECK ("platform_fee_bps" >= 0 AND "platform_fee_bps" <= 10000)
);
--> statement-breakpoint
ALTER TABLE "payments"."payment_gateway_configs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payments"."payout_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid NOT NULL,
	"payment_gateway_config_id" uuid NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"gateway_code" varchar(100) NOT NULL,
	"gateway_account_id" varchar(100) NOT NULL,
	"is_main_account" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_payout_accounts_bank_gateway" UNIQUE("bank_account_id","gateway_code"),
	CONSTRAINT "uq_payout_accounts_id_le" UNIQUE("id","legal_entity_id"),
	CONSTRAINT "uq_payout_accounts_id_bank" UNIQUE("id","bank_account_id"),
	CONSTRAINT "uq_payout_accounts_config_account" UNIQUE("payment_gateway_config_id","gateway_account_id")
);
--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payments"."payout_channel_bank_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"legal_entity_id" uuid NOT NULL,
	"site_id" uuid,
	"app_id" uuid,
	"channel" "payments"."payment_channel_type",
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_payout_channel_bank_accounts_id_bank" UNIQUE("id","bank_account_id"),
	CONSTRAINT "uq_payout_channel_bank_accounts_scope" UNIQUE NULLS NOT DISTINCT("legal_entity_id","site_id","app_id","channel"),
	CONSTRAINT "payout_channel_bank_accounts_app_channel_chk" CHECK ("app_id" IS NULL OR "channel" = 'APP')
);
--> statement-breakpoint
ALTER TABLE "payments"."payout_channel_bank_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payments"."payout_channels" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"payout_channel_bank_account_id" uuid NOT NULL,
	"payout_account_id" uuid NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_payout_channels_channel_account" UNIQUE("payout_channel_bank_account_id","payout_account_id")
);
--> statement-breakpoint
ALTER TABLE "payments"."payout_channels" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_payout_accounts_le" ON "payments"."payout_accounts" ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_payout_accounts_config" ON "payments"."payout_accounts" ("payment_gateway_config_id");--> statement-breakpoint
CREATE INDEX "idx_payout_accounts_bank_account" ON "payments"."payout_accounts" ("bank_account_id");--> statement-breakpoint
CREATE INDEX "idx_payout_channel_bank_accounts_le" ON "payments"."payout_channel_bank_accounts" ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_payout_channel_bank_accounts_bank_account" ON "payments"."payout_channel_bank_accounts" ("bank_account_id");--> statement-breakpoint
CREATE INDEX "idx_payout_channels_account" ON "payments"."payout_channels" ("payout_account_id");--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" ADD CONSTRAINT "payout_accounts_config_gateway_fkey" FOREIGN KEY ("payment_gateway_config_id","gateway_code") REFERENCES "payments"."payment_gateway_configs"("id","gateway_code") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "payments"."payout_channels" ADD CONSTRAINT "payout_channels_channel_bank_fkey" FOREIGN KEY ("payout_channel_bank_account_id","bank_account_id") REFERENCES "payments"."payout_channel_bank_accounts"("id","bank_account_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "payments"."payout_channels" ADD CONSTRAINT "payout_channels_account_bank_fkey" FOREIGN KEY ("payout_account_id","bank_account_id") REFERENCES "payments"."payout_accounts"("id","bank_account_id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "payments"."payment_gateway_configs" AS PERMISSIVE FOR ALL TO public USING (organization_id IS NULL OR organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "payments"."payout_accounts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "payments"."payout_channel_bank_accounts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "payments"."payout_channels" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));