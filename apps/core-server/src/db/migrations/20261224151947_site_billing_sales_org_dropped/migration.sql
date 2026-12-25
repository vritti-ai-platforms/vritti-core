ALTER TABLE "core"."sites" DROP CONSTRAINT "sites_billing_sales_organization_fk";--> statement-breakpoint
DROP INDEX "core"."sites_billing_sales_organization_id_idx";--> statement-breakpoint
ALTER TABLE "core"."sites" DROP COLUMN "billing_sales_organization_id";