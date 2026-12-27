CREATE TYPE "commerce"."line_price_source" AS ENUM('PRICE_LIST', 'LAST_ORDER', 'QUOTATION', 'MANUAL', 'CATALOG');--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD COLUMN "price_source" "commerce"."line_price_source";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "price_source" "commerce"."line_price_source";