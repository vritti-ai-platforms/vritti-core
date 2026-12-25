CREATE TABLE "core"."distribution_channels" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"name" varchar(255) NOT NULL,
	"code" varchar(100) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "distribution_channels_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "core"."distribution_channels" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."sales_organization_channels" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid NOT NULL,
	"distribution_channel_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sales_organization_channels_unique" UNIQUE("sales_organization_id","distribution_channel_id")
);
--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channels" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."sales_organization_channel_sites" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid NOT NULL,
	"distribution_channel_id" uuid NOT NULL,
	"site_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channel_sites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY "org_isolation" ON "core"."sales_area_sites";--> statement-breakpoint
ALTER TABLE "core"."sales_areas" DROP CONSTRAINT "sales_areas_sales_organization_id_sales_organizations_id_fkey";--> statement-breakpoint
DROP TABLE "core"."sales_area_sites";--> statement-breakpoint
ALTER TABLE "core"."sales_areas" DROP CONSTRAINT "sales_areas_code_chk";--> statement-breakpoint
DROP INDEX "core"."sales_areas_sales_organization_id_idx";--> statement-breakpoint
DROP INDEX "core"."sales_areas_sales_org_code_unique";--> statement-breakpoint
DROP INDEX "core"."sales_organization_divisions_unique";--> statement-breakpoint
ALTER TABLE "core"."sites" ADD COLUMN "billing_sales_area_id" uuid;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD COLUMN "legal_entity_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD COLUMN "distribution_channel_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD COLUMN "division_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" DROP COLUMN "name";--> statement-breakpoint
ALTER TABLE "core"."sales_areas" DROP COLUMN "code";--> statement-breakpoint
ALTER TABLE "core"."sales_areas" DROP COLUMN "sort_order";--> statement-breakpoint
ALTER TABLE "core"."sales_organization_divisions" ADD CONSTRAINT "sales_organization_divisions_unique" UNIQUE("sales_organization_id","division_id");--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD CONSTRAINT "sales_areas_id_legal_entity_unique" UNIQUE("id","legal_entity_id");--> statement-breakpoint
CREATE INDEX "distribution_channels_organization_id_idx" ON "core"."distribution_channels" ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "distribution_channels_org_code_unique" ON "core"."distribution_channels" ("organization_id","code");--> statement-breakpoint
CREATE INDEX "sales_organization_channels_channel_id_idx" ON "core"."sales_organization_channels" ("distribution_channel_id");--> statement-breakpoint
CREATE INDEX "sites_billing_sales_area_id_idx" ON "core"."sites" ("billing_sales_area_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_areas_unique" ON "core"."sales_areas" ("sales_organization_id","distribution_channel_id","division_id");--> statement-breakpoint
CREATE INDEX "sales_areas_channel_idx" ON "core"."sales_areas" ("sales_organization_id","distribution_channel_id");--> statement-breakpoint
CREATE INDEX "sales_areas_division_idx" ON "core"."sales_areas" ("sales_organization_id","division_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_organization_channel_sites_unique" ON "core"."sales_organization_channel_sites" ("sales_organization_id","distribution_channel_id","site_id");--> statement-breakpoint
CREATE INDEX "sales_organization_channel_sites_site_id_idx" ON "core"."sales_organization_channel_sites" ("site_id");--> statement-breakpoint
ALTER TABLE "core"."distribution_channels" ADD CONSTRAINT "distribution_channels_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channels" ADD CONSTRAINT "sales_organization_channels_uHdLG2eZvXf2_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channels" ADD CONSTRAINT "sales_organization_channels_R8TnCubwK778_fkey" FOREIGN KEY ("sales_organization_id") REFERENCES "core"."sales_organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channels" ADD CONSTRAINT "sales_organization_channels_mSiKWHaSmlxs_fkey" FOREIGN KEY ("distribution_channel_id") REFERENCES "core"."distribution_channels"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."sites" ADD CONSTRAINT "sites_billing_sales_area_fk" FOREIGN KEY ("billing_sales_area_id","legal_entity_id") REFERENCES "core"."sales_areas"("id","legal_entity_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD CONSTRAINT "sales_areas_sales_organization_fk" FOREIGN KEY ("sales_organization_id","legal_entity_id") REFERENCES "core"."sales_organizations"("id","legal_entity_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD CONSTRAINT "sales_areas_channel_fk" FOREIGN KEY ("sales_organization_id","distribution_channel_id") REFERENCES "core"."sales_organization_channels"("sales_organization_id","distribution_channel_id");--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD CONSTRAINT "sales_areas_division_fk" FOREIGN KEY ("sales_organization_id","division_id") REFERENCES "core"."sales_organization_divisions"("sales_organization_id","division_id");--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channel_sites" ADD CONSTRAINT "sales_organization_channel_sites_ayFEwaSAm45W_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channel_sites" ADD CONSTRAINT "sales_organization_channel_sites_mQK2LTAbofPw_fkey" FOREIGN KEY ("sales_organization_id") REFERENCES "core"."sales_organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channel_sites" ADD CONSTRAINT "sales_organization_channel_sites_site_id_sites_id_fkey" FOREIGN KEY ("site_id") REFERENCES "core"."sites"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_channel_sites" ADD CONSTRAINT "sales_organization_channel_sites_channel_fk" FOREIGN KEY ("sales_organization_id","distribution_channel_id") REFERENCES "core"."sales_organization_channels"("sales_organization_id","distribution_channel_id");--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."distribution_channels" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."sales_organization_channels" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."sales_organization_channel_sites" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));