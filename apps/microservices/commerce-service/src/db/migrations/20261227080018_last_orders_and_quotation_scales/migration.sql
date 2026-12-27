CREATE TABLE "commerce"."supplier_item_last_orders" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"site_id" uuid NOT NULL,
	"supplier_item_id" uuid NOT NULL,
	"mrp_id" uuid,
	"purchase_order_item_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_last_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD COLUMN "scales" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_last_orders_item_mrp" ON "commerce"."supplier_item_last_orders" ("supplier_item_id","purchasing_organization_id","site_id",coalesce("mrp_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "idx_supplier_item_last_orders_site" ON "commerce"."supplier_item_last_orders" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_last_orders_purchasing_org" ON "commerce"."supplier_item_last_orders" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_last_orders_line" ON "commerce"."supplier_item_last_orders" ("purchase_order_item_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_last_orders_mrp" ON "commerce"."supplier_item_last_orders" ("mrp_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_last_orders" ADD CONSTRAINT "supplier_item_last_orders_nSDze9McvSQy_fkey" FOREIGN KEY ("supplier_item_id") REFERENCES "commerce"."supplier_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_last_orders" ADD CONSTRAINT "supplier_item_last_orders_mrp_id_inventory_item_mrps_id_fkey" FOREIGN KEY ("mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_last_orders" ADD CONSTRAINT "supplier_item_last_orders_GbZtvEnyVwsm_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_item_last_orders" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_item_last_orders" AS RESTRICTIVE FOR DELETE TO public USING (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false));