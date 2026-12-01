CREATE TABLE "commerce"."order_item_stock_issues" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_id" uuid NOT NULL,
	"order_item_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quant_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_item_stock_issues" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_order_item_stock_issues_order" ON "commerce"."order_item_stock_issues" ("order_id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_stock_issues" ADD CONSTRAINT "order_item_stock_issues_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_stock_issues" ADD CONSTRAINT "order_item_stock_issues_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_stock_issues" ADD CONSTRAINT "order_item_stock_issues_8RLtwcTKIPzp_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_stock_issues" ADD CONSTRAINT "order_item_stock_issues_quant_id_inventory_item_quants_id_fkey" FOREIGN KEY ("quant_id") REFERENCES "commerce"."inventory_item_quants"("id");--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_item_stock_issues" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));