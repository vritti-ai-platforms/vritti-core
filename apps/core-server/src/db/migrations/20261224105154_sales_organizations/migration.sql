ALTER TYPE "core"."scope_type" ADD VALUE 'SALES_ORG' BEFORE 'PURCHASING_ORG';--> statement-breakpoint
CREATE TABLE "core"."divisions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"name" varchar(255) NOT NULL,
	"code" varchar(100) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "divisions_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "core"."divisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."sales_organization_divisions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid NOT NULL,
	"division_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "core"."sales_organization_divisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."sales_organizations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"code" varchar(100) NOT NULL,
	"feature_locks" jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sales_organizations_id_legal_entity_unique" UNIQUE("id","legal_entity_id"),
	CONSTRAINT "sales_organizations_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "core"."sales_organizations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."sales_area_sites" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_area_id" uuid NOT NULL,
	"site_id" uuid NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "core"."sales_area_sites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."sales_areas" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"code" varchar(100) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sales_areas_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "core"."sites" ADD COLUMN "billing_sales_organization_id" uuid;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" ADD COLUMN "sales_organization_id" uuid;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" DROP CONSTRAINT "user_role_assignments_user_target_unique";--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_target_unique" UNIQUE NULLS NOT DISTINCT("user_id","site_id","site_group_id","legal_entity_id","purchasing_organization_id","sales_organization_id");--> statement-breakpoint
CREATE INDEX "divisions_organization_id_idx" ON "core"."divisions" ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "divisions_org_code_unique" ON "core"."divisions" ("organization_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_organization_divisions_unique" ON "core"."sales_organization_divisions" ("sales_organization_id","division_id");--> statement-breakpoint
CREATE INDEX "sales_organization_divisions_division_id_idx" ON "core"."sales_organization_divisions" ("division_id");--> statement-breakpoint
CREATE INDEX "sales_organizations_organization_id_idx" ON "core"."sales_organizations" ("organization_id");--> statement-breakpoint
CREATE INDEX "sales_organizations_legal_entity_id_idx" ON "core"."sales_organizations" ("legal_entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_organizations_org_code_unique" ON "core"."sales_organizations" ("organization_id","code");--> statement-breakpoint
CREATE INDEX "sites_billing_sales_organization_id_idx" ON "core"."sites" ("billing_sales_organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_area_sites_unique" ON "core"."sales_area_sites" ("sales_area_id","site_id");--> statement-breakpoint
CREATE INDEX "sales_area_sites_site_id_idx" ON "core"."sales_area_sites" ("site_id");--> statement-breakpoint
CREATE INDEX "sales_areas_sales_organization_id_idx" ON "core"."sales_areas" ("sales_organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_areas_sales_org_code_unique" ON "core"."sales_areas" ("sales_organization_id","code");--> statement-breakpoint
ALTER TABLE "core"."divisions" ADD CONSTRAINT "divisions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_divisions" ADD CONSTRAINT "sales_organization_divisions_SZAinAmMj74U_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_divisions" ADD CONSTRAINT "sales_organization_divisions_4E9Jltpbpyk2_fkey" FOREIGN KEY ("sales_organization_id") REFERENCES "core"."sales_organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organization_divisions" ADD CONSTRAINT "sales_organization_divisions_division_id_divisions_id_fkey" FOREIGN KEY ("division_id") REFERENCES "core"."divisions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."sales_organizations" ADD CONSTRAINT "sales_organizations_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_organizations" ADD CONSTRAINT "sales_organizations_legal_entity_id_legal_entities_id_fkey" FOREIGN KEY ("legal_entity_id") REFERENCES "core"."legal_entities"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."sites" ADD CONSTRAINT "sites_billing_sales_organization_fk" FOREIGN KEY ("billing_sales_organization_id","legal_entity_id") REFERENCES "core"."sales_organizations"("id","legal_entity_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."sales_area_sites" ADD CONSTRAINT "sales_area_sites_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_area_sites" ADD CONSTRAINT "sales_area_sites_sales_area_id_sales_areas_id_fkey" FOREIGN KEY ("sales_area_id") REFERENCES "core"."sales_areas"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_area_sites" ADD CONSTRAINT "sales_area_sites_site_id_sites_id_fkey" FOREIGN KEY ("site_id") REFERENCES "core"."sites"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD CONSTRAINT "sales_areas_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."sales_areas" ADD CONSTRAINT "sales_areas_sales_organization_id_sales_organizations_id_fkey" FOREIGN KEY ("sales_organization_id") REFERENCES "core"."sales_organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" ADD CONSTRAINT "user_role_assignments_4siZsdHPm4VY_fkey" FOREIGN KEY ("sales_organization_id") REFERENCES "core"."sales_organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" DROP CONSTRAINT "user_role_assignments_single_target", ADD CONSTRAINT "user_role_assignments_single_target" CHECK (num_nonnulls(site_id, site_group_id, legal_entity_id, purchasing_organization_id, sales_organization_id) <= 1);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."divisions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."sales_organization_divisions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."sales_organizations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."sales_area_sites" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."sales_areas" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));