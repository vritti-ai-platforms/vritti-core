ALTER TYPE "core"."scope_type" ADD VALUE 'PURCHASING_ORG' BEFORE 'SITE_GROUP';--> statement-breakpoint
CREATE TABLE "core"."purchasing_organizations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"name" varchar(255) NOT NULL,
	"code" varchar(100) NOT NULL,
	"currency_code" char(3) NOT NULL,
	"feature_locks" jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "core"."purchasing_organizations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."purchasing_organization_sites" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid NOT NULL,
	"site_id" uuid NOT NULL,
	"is_standard" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "core"."purchasing_organization_sites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "core"."user_role_assignment_purchasing_groups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"role_assignment_id" uuid NOT NULL,
	"purchasing_group_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" ADD COLUMN "purchasing_organization_id" uuid;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" DROP CONSTRAINT "user_role_assignments_user_target_unique";--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_target_unique" UNIQUE NULLS NOT DISTINCT("user_id","site_id","site_group_id","legal_entity_id","purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "purchasing_organizations_organization_id_idx" ON "core"."purchasing_organizations" ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_organizations_org_code_unique" ON "core"."purchasing_organizations" ("organization_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_organization_sites_unique" ON "core"."purchasing_organization_sites" ("purchasing_organization_id","site_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchasing_organization_sites_standard_unique" ON "core"."purchasing_organization_sites" ("site_id") WHERE is_standard;--> statement-breakpoint
CREATE INDEX "purchasing_organization_sites_site_id_idx" ON "core"."purchasing_organization_sites" ("site_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_role_assignment_purchasing_groups_unique" ON "core"."user_role_assignment_purchasing_groups" ("role_assignment_id","purchasing_group_id");--> statement-breakpoint
ALTER TABLE "core"."purchasing_organizations" ADD CONSTRAINT "purchasing_organizations_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."purchasing_organization_sites" ADD CONSTRAINT "purchasing_organization_sites_ptBcVywaDEhi_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."purchasing_organization_sites" ADD CONSTRAINT "purchasing_organization_sites_TiWWbV0vp1Me_fkey" FOREIGN KEY ("purchasing_organization_id") REFERENCES "core"."purchasing_organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."purchasing_organization_sites" ADD CONSTRAINT "purchasing_organization_sites_site_id_sites_id_fkey" FOREIGN KEY ("site_id") REFERENCES "core"."sites"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" ADD CONSTRAINT "user_role_assignments_xrftZSdmQVEW_fkey" FOREIGN KEY ("purchasing_organization_id") REFERENCES "core"."purchasing_organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignment_purchasing_groups" ADD CONSTRAINT "user_role_assignment_purchasing_groups_hkxBeYnJVTNx_fkey" FOREIGN KEY ("role_assignment_id") REFERENCES "core"."user_role_assignments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" DROP CONSTRAINT "user_role_assignments_single_target", ADD CONSTRAINT "user_role_assignments_single_target" CHECK (num_nonnulls(site_id, site_group_id, legal_entity_id, purchasing_organization_id) <= 1);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."purchasing_organizations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."purchasing_organization_sites" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));