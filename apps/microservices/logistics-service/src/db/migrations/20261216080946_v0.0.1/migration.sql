CREATE TYPE "logistics"."logistics_pricing_basis" AS ENUM('PER_PACKAGE', 'TOTAL_WEIGHT');--> statement-breakpoint
CREATE TABLE "logistics"."provider_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"provider_code" varchar(100) NOT NULL,
	"label" varchar(100) NOT NULL,
	"mode" "logistics"."logistics_account_mode" NOT NULL,
	"credentials" text NOT NULL,
	"webhook_secret" text,
	"verified_at" timestamp,
	"webhook_code" varchar(64) NOT NULL,
	"webhook_verified_at" timestamp,
	"last_webhook_at" timestamp,
	"logo_light_url" varchar(1000),
	"logo_dark_url" varchar(1000),
	"pricing_basis" "logistics"."logistics_pricing_basis" DEFAULT 'PER_PACKAGE'::"logistics"."logistics_pricing_basis" NOT NULL,
	"volumetric_divisor" integer DEFAULT 5000 NOT NULL,
	"multi_package_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_provider_accounts_org_provider_label" UNIQUE("organization_id","provider_code","label"),
	CONSTRAINT "uq_provider_accounts_org_provider_webhook_code" UNIQUE("organization_id","provider_code","webhook_code"),
	CONSTRAINT "uq_provider_accounts_id_provider" UNIQUE("id","provider_code"),
	CONSTRAINT "provider_accounts_provider_code_chk" CHECK ("provider_code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "provider_accounts_volumetric_divisor_chk" CHECK ("volumetric_divisor" > 0)
);
--> statement-breakpoint
ALTER TABLE "logistics"."provider_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "logistics"."provider_assignments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid,
	"site_id" uuid,
	"provider_code" varchar(100) NOT NULL,
	"logistics_provider_account_id" uuid,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_provider_assignments_level_provider" UNIQUE NULLS NOT DISTINCT("organization_id","legal_entity_id","site_id","provider_code"),
	CONSTRAINT "provider_assignments_level_chk" CHECK ("legal_entity_id" IS NULL OR "site_id" IS NULL),
	CONSTRAINT "provider_assignments_enabled_account_chk" CHECK (NOT "is_enabled" OR "logistics_provider_account_id" IS NOT NULL),
	CONSTRAINT "provider_assignments_provider_code_chk" CHECK ("provider_code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "logistics"."provider_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_provider_assignments_account" ON "logistics"."provider_assignments" ("logistics_provider_account_id");--> statement-breakpoint
CREATE INDEX "idx_provider_assignments_le" ON "logistics"."provider_assignments" ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_provider_assignments_site" ON "logistics"."provider_assignments" ("site_id");--> statement-breakpoint
ALTER TABLE "logistics"."provider_assignments" ADD CONSTRAINT "provider_assignments_account_provider_fkey" FOREIGN KEY ("logistics_provider_account_id","provider_code") REFERENCES "logistics"."provider_accounts"("id","provider_code") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "logistics"."provider_accounts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "logistics"."provider_assignments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));