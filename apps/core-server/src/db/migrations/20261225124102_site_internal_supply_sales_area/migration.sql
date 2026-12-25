ALTER TABLE "core"."sites" RENAME COLUMN "billing_sales_area_id" TO "internal_supply_sales_area_id";--> statement-breakpoint
ALTER INDEX "core"."sites_billing_sales_area_id_idx" RENAME TO "sites_internal_supply_sales_area_id_idx";--> statement-breakpoint
ALTER TABLE "core"."sites" RENAME CONSTRAINT "sites_billing_sales_area_fk" TO "sites_internal_supply_sales_area_fk";