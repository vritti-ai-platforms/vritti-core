DROP POLICY "org_isolation" ON "core"."site_groups";--> statement-breakpoint
ALTER TABLE "core"."sites" DROP CONSTRAINT "sites_group_id_site_groups_id_fkey";--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" DROP CONSTRAINT "user_role_assignments_site_group_id_site_groups_id_fkey";--> statement-breakpoint
DROP TABLE "core"."site_groups";--> statement-breakpoint
DROP INDEX "core"."sites_group_id_idx";--> statement-breakpoint
ALTER TABLE "core"."roles" ALTER COLUMN "scope" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "core"."roles" ALTER COLUMN "scope" DROP DEFAULT;--> statement-breakpoint
DROP TYPE "core"."scope_type";--> statement-breakpoint
CREATE TYPE "core"."scope_type" AS ENUM('ORG', 'LE', 'SALES_ORG', 'PURCHASING_ORG', 'SITE');--> statement-breakpoint
ALTER TABLE "core"."roles" ALTER COLUMN "scope" SET DATA TYPE "core"."scope_type" USING "scope"::"core"."scope_type";--> statement-breakpoint
ALTER TABLE "core"."roles" ALTER COLUMN "scope" SET DEFAULT 'ORG'::"core"."scope_type";--> statement-breakpoint
ALTER TABLE "core"."sites" DROP COLUMN "group_id";--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" DROP CONSTRAINT "user_role_assignments_user_target_unique";--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" ADD CONSTRAINT "user_role_assignments_user_target_unique" UNIQUE NULLS NOT DISTINCT("user_id","site_id","legal_entity_id","purchasing_organization_id","sales_organization_id");--> statement-breakpoint
ALTER TABLE "core"."user_role_assignments" DROP CONSTRAINT "user_role_assignments_single_target", ADD CONSTRAINT "user_role_assignments_single_target" CHECK (num_nonnulls(site_id, legal_entity_id, purchasing_organization_id, sales_organization_id) <= 1);