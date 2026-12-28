DROP POLICY "reach_read_site" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "reach_read_po_le" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."catalog_price_record_scales";--> statement-breakpoint
DROP POLICY "reach_read_po_le" ON "commerce"."catalog_price_record_scales";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."catalog_price_records";--> statement-breakpoint
DROP POLICY "reach_read_po_le" ON "commerce"."catalog_price_records";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "reach_read_po_le" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."price_list_members";--> statement-breakpoint
DROP POLICY "reach_read_po_le" ON "commerce"."price_list_members";--> statement-breakpoint
CREATE POLICY "reach_read_site_po" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_site_po" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."catalog_price_record_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_site_po" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_site_po" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_site_po" ON "commerce"."price_list_members" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."price_list_members" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (false);--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."catalog_listings" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."catalog_price_record_scales" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."catalog_price_records" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."catalogs" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."price_list_members" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));