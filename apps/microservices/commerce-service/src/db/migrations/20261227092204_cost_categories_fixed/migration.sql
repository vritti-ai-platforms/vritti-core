CREATE TYPE "commerce"."cost_category" AS ENUM('ITEM', 'FREIGHT', 'CUSTOMS', 'UNPLANNED_DELIVERY_COST');--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."cost_categories";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_costs" DROP CONSTRAINT "inventory_item_costs_category_id_cost_categories_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" DROP CONSTRAINT "supplier_billing_lines_cost_category_id_cost_categories_id_fkey";--> statement-breakpoint
DROP TABLE "commerce"."cost_categories";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_costs" ADD COLUMN "category" "commerce"."cost_category" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_costs" ALTER COLUMN "category_id" DROP NOT NULL;--> statement-breakpoint
DROP INDEX "commerce"."idx_inventory_item_costs_category";--> statement-breakpoint
CREATE INDEX "idx_inventory_item_costs_category" ON "commerce"."inventory_item_costs" ("category","source_type","source_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" DROP CONSTRAINT "supplier_billing_lines_item_chk", ADD CONSTRAINT "supplier_billing_lines_item_chk" CHECK ("line_type" <> 'ITEM' OR ("purchase_order_item_id" IS NOT NULL AND "inventory_item_id" IS NOT NULL AND "uom_id" IS NOT NULL AND "invoiced_qty" IS NOT NULL AND "free_qty" IS NOT NULL AND "invoiced_primary_qty" IS NOT NULL AND "free_primary_qty" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" DROP CONSTRAINT "supplier_billing_lines_charge_chk", ADD CONSTRAINT "supplier_billing_lines_charge_chk" CHECK ("line_type" <> 'CHARGE' OR ("purchase_order_item_id" IS NULL AND "goods_receipt_item_id" IS NULL AND "goods_receipt_lot_id" IS NULL AND "inventory_item_id" IS NULL));--> statement-breakpoint
DROP TYPE "commerce"."cost_category_kind";