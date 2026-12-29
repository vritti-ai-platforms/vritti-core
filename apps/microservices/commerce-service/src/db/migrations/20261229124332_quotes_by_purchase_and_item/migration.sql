ALTER TABLE "commerce"."supplier_quotation_items" DROP CONSTRAINT "supplier_quotation_items_LrBa6X1qP5uZ_fkey";--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_quotation_items_purchase_item";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_quotation_items_purchase_item";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" DROP COLUMN "purchase_item_id";