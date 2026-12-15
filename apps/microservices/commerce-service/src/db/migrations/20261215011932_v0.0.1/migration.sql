ALTER TABLE "commerce"."purchase_item_allocations" ADD COLUMN "is_manual_price" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD COLUMN "order_date" date;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD COLUMN "default_order_date" date;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "order_date_fixed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DROP INDEX "commerce"."uq_purchase_orders_open_draft";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchase_orders_open_draft" ON "commerce"."purchase_orders" ("organization_id","site_id","supplier_id",coalesce("purchasing_group_id", '00000000-0000-0000-0000-000000000000'::uuid),"currency_code",(case when "order_date_fixed" then "order_date" else 'infinity'::date end)) WHERE "status" = 'DRAFT';