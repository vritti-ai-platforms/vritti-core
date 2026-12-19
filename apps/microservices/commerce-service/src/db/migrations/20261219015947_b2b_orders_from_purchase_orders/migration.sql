ALTER TYPE "commerce"."order_source" ADD VALUE 'PURCHASE_ORDER';--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD COLUMN "purchase_order_item_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "purchase_order_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "invoice_expected" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "quantity" SET DATA TYPE numeric(12,3) USING "quantity"::numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "quantity" SET DEFAULT '1';--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "fulfilled_quantity" SET DATA TYPE numeric(12,3) USING "fulfilled_quantity"::numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "fulfilled_quantity" SET DEFAULT '0';--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "allocated_quantity" SET DATA TYPE numeric(12,3) USING "allocated_quantity"::numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "allocated_quantity" SET DEFAULT '0';--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "payment_status" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ALTER COLUMN "payment_term_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD CONSTRAINT "uq_order_items_purchase_order_item" UNIQUE("purchase_order_item_id");--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "uq_orders_purchase_order" UNIQUE("purchase_order_id");--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD CONSTRAINT "order_items_purchase_order_item_id_purchase_order_items_id_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_purchase_order_id_purchase_orders_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "commerce"."purchase_orders"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_b2b_chk" CHECK (("type"::text = 'B2B') = ("purchase_order_id" is not null) and ("type"::text = 'B2B') = ("channel"::text = 'PURCHASE_ORDER') and ("type"::text = 'B2B') = ("payment_status" is null));--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD CONSTRAINT "purchase_orders_payment_term_chk" CHECK ("payment_term_id" is not null or "purchase_type" = 'STOCK_TRANSFER');--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD CONSTRAINT "purchase_orders_invoice_expected_chk" CHECK ("invoice_expected" or "purchase_type" = 'STOCK_TRANSFER');