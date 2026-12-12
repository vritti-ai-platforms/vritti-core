ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "supplier_item_code" varchar(100);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "supplier_item_name" varchar(255);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_items" ADD COLUMN "supplier_item_name" varchar(255);