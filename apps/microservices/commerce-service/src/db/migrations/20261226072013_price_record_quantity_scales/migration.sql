CREATE TYPE "commerce"."price_scale_basis" AS ENUM('NONE', 'QUANTITY');--> statement-breakpoint
CREATE TABLE "commerce"."catalog_price_record_scales" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL,
	"price_record_id" uuid NOT NULL,
	"from_quantity" numeric(12,3) NOT NULL,
	"amount" bigint,
	"percent" numeric(7,4),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_catalog_price_record_scales_quantity" UNIQUE("price_record_id","from_quantity"),
	CONSTRAINT "catalog_price_record_scales_quantity_chk" CHECK ("from_quantity" > 0),
	CONSTRAINT "catalog_price_record_scales_value_chk" CHECK (("amount" is null) <> ("percent" is null)),
	CONSTRAINT "catalog_price_record_scales_percent_chk" CHECK ("percent" is null or ("percent" > 0 and "percent" <= 1000)),
	CONSTRAINT "catalog_price_record_scales_amount_chk" CHECK ("amount" is null or "amount" >= 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ADD COLUMN "scale_basis" "commerce"."price_scale_basis" DEFAULT 'NONE'::"commerce"."price_scale_basis" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" ADD CONSTRAINT "catalog_price_record_scales_nYWtgRWjUYUU_fkey" FOREIGN KEY ("price_record_id") REFERENCES "commerce"."catalog_price_records"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ADD CONSTRAINT "price_elements_scale_basis_chk" CHECK ("scale_basis" = 'NONE' or "source" = 'RECORD');--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalog_price_record_scales" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_le" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org" USING (false);--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));