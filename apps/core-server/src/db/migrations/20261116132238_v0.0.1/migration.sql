CREATE TYPE "core"."logistics_account_mode" AS ENUM('TEST', 'LIVE');--> statement-breakpoint
CREATE TABLE "core"."logistics_provider_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid NOT NULL,
	"provider_code" varchar(100) NOT NULL,
	"label" varchar(100) NOT NULL,
	"mode" "core"."logistics_account_mode" NOT NULL,
	"credentials" text NOT NULL,
	"webhook_secret" text,
	"verified_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_logistics_provider_accounts_org_provider_label" UNIQUE("organization_id","provider_code","label"),
	CONSTRAINT "uq_logistics_provider_accounts_id_provider" UNIQUE("id","provider_code"),
	CONSTRAINT "logistics_provider_accounts_provider_code_chk" CHECK ("provider_code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."logistics_provider_assignments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid NOT NULL,
	"legal_entity_id" uuid,
	"site_id" uuid,
	"provider_code" varchar(100) NOT NULL,
	"logistics_provider_account_id" uuid,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_logistics_provider_assignments_level_provider" UNIQUE NULLS NOT DISTINCT("organization_id","legal_entity_id","site_id","provider_code"),
	CONSTRAINT "logistics_provider_assignments_level_chk" CHECK ("legal_entity_id" IS NULL OR "site_id" IS NULL),
	CONSTRAINT "logistics_provider_assignments_enabled_account_chk" CHECK (NOT "is_enabled" OR "logistics_provider_account_id" IS NOT NULL),
	CONSTRAINT "logistics_provider_assignments_provider_code_chk" CHECK ("provider_code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_logistics_provider_assignments_account" ON "core"."logistics_provider_assignments" ("logistics_provider_account_id");--> statement-breakpoint
CREATE INDEX "idx_logistics_provider_assignments_le" ON "core"."logistics_provider_assignments" ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_logistics_provider_assignments_site" ON "core"."logistics_provider_assignments" ("site_id");--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD CONSTRAINT "logistics_provider_accounts_atZSQABU8lWH_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_assignments" ADD CONSTRAINT "logistics_provider_assignments_YvlWiopOoF0f_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_assignments" ADD CONSTRAINT "logistics_provider_assignments_MJc0FMbIVi7C_fkey" FOREIGN KEY ("legal_entity_id") REFERENCES "core"."legal_entities"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_assignments" ADD CONSTRAINT "logistics_provider_assignments_site_id_sites_id_fkey" FOREIGN KEY ("site_id") REFERENCES "core"."sites"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_assignments" ADD CONSTRAINT "logistics_provider_assignments_account_provider_fkey" FOREIGN KEY ("logistics_provider_account_id","provider_code") REFERENCES "core"."logistics_provider_accounts"("id","provider_code") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."logistics_provider_accounts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."logistics_provider_assignments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));