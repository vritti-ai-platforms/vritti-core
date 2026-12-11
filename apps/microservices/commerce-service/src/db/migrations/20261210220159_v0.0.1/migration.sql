ALTER TABLE "commerce"."supplier_item_purchasing_orgs" RENAME TO "supplier_item_purchasing_data";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" DROP CONSTRAINT "supplier_item_purchasing_orgs_min_order_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" RENAME CONSTRAINT "supplier_item_purchasing_orgs_lead_time_chk" TO "supplier_item_purchasing_data_lead_time_chk";--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_item_purchasing_orgs_item";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_item_purchasing_orgs_site";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_item_purchasing_orgs_purchasing_org";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_purchasing_data_item" ON "commerce"."supplier_item_purchasing_data" ("supplier_item_id","purchasing_organization_id",coalesce("site_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "idx_supplier_item_purchasing_data_site" ON "commerce"."supplier_item_purchasing_data" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_purchasing_data_purchasing_org" ON "commerce"."supplier_item_purchasing_data" ("purchasing_organization_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD CONSTRAINT "supplier_item_purchasing_data_min_order_chk" CHECK ("min_order_quantity" > 0);