CREATE POLICY "reach_read_site" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "cart_reach_site" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "cart_reach_po_sg" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "cart_reach_le" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "cart_reach_org" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_site" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_po_sg" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_le" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_org" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_site" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_po_sg" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_le" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_org" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_site" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_po_sg" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_le" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_org" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_reach_site" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_reach_po_sg" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_reach_le" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_reach_org" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."offerings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."offerings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."offerings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."purchases" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."purchases" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_le_enrollments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_site_items" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."supplier_site_items" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_site_items" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));