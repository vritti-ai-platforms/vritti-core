ALTER TABLE "commerce"."order_item_stock_issues" RENAME TO "order_item_quant_allocations";--> statement-breakpoint
ALTER INDEX "commerce"."idx_order_item_stock_issues_order" RENAME TO "idx_order_item_quant_allocations_order";--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD COLUMN "serial_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD COLUMN "issued_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD COLUMN "allocated_quantity" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_WB0jEQrdAb9O_fkey" FOREIGN KEY ("serial_id") REFERENCES "commerce"."inventory_item_serials"("id");--> statement-breakpoint
UPDATE "commerce"."order_item_quant_allocations" SET "issued_at" = "created_at";--> statement-breakpoint
UPDATE "commerce"."order_items" SET "allocated_quantity" = "fulfilled_quantity";
