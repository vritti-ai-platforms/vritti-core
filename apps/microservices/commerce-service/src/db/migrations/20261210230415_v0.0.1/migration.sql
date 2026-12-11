ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP CONSTRAINT "supplier_source_list_supplier_item_id_supplier_items_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP CONSTRAINT "uq_supplier_sourcing_rules";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_sourcing_rules_purchasing_org";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP COLUMN "purchasing_organization_id";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP COLUMN "supplier_item_id";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ALTER COLUMN "supplier_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD CONSTRAINT "uq_inventory_item_sourcing_rules" UNIQUE("inventory_item_id","site_id","supplier_id");