CREATE TABLE "commerce"."supplier_item_price_scales" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"site_id" uuid,
	"price_id" uuid NOT NULL,
	"from_qty" numeric(12,3) NOT NULL,
	"unit_price" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_item_price_scales_from" UNIQUE("price_id","from_qty"),
	CONSTRAINT "supplier_item_price_scales_from_qty_chk" CHECK ("from_qty" > 0),
	CONSTRAINT "supplier_item_price_scales_unit_price_chk" CHECK ("unit_price" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_price_scales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_quotation_item_scales" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"quotation_id" uuid NOT NULL,
	"quotation_item_id" uuid NOT NULL,
	"from_qty" numeric(12,3) NOT NULL,
	"unit_price" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_quotation_item_scales_from" UNIQUE("quotation_item_id","from_qty"),
	CONSTRAINT "supplier_quotation_item_scales_from_qty_chk" CHECK ("from_qty" > 0),
	CONSTRAINT "supplier_quotation_item_scales_unit_price_chk" CHECK ("unit_price" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_item_scales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" DROP COLUMN "scales";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" DROP COLUMN "scales";--> statement-breakpoint
CREATE INDEX "idx_supplier_item_price_scales_purchasing_org" ON "commerce"."supplier_item_price_scales" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_price_scales_site" ON "commerce"."supplier_item_price_scales" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_quotation_item_scales_quotation" ON "commerce"."supplier_quotation_item_scales" ("quotation_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_price_scales" ADD CONSTRAINT "supplier_item_price_scales_TDWQTCZSb3Io_fkey" FOREIGN KEY ("price_id") REFERENCES "commerce"."supplier_item_prices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_item_scales" ADD CONSTRAINT "supplier_quotation_item_scales_kEQ5rDx8Dz4F_fkey" FOREIGN KEY ("quotation_id") REFERENCES "commerce"."supplier_quotations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_item_scales" ADD CONSTRAINT "supplier_quotation_item_scales_sNXJ03fM4Hyh_fkey" FOREIGN KEY ("quotation_item_id") REFERENCES "commerce"."supplier_quotation_items"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_item_price_scales" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_item_price_scales" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_quotation_item_scales" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_quotation_item_scales" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_quotation_item_scales" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_quotation_item_scales" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_quotation_item_scales" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));