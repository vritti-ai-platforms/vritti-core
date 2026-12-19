CREATE SEQUENCE "commerce"."order_delivery_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "commerce"."order_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"order_id" uuid NOT NULL,
	"delivery_number" varchar(50) NOT NULL,
	"handed_over_at" timestamp with time zone NOT NULL,
	"logistics_shipment_id" uuid CONSTRAINT "uq_order_deliveries_logistics_shipment" UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_deliveries_org_number" UNIQUE("organization_id","delivery_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_deliveries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ADD COLUMN "order_delivery_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD COLUMN "order_delivery_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD COLUMN "shipped_quantity" numeric(12,3) DEFAULT '0' NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_order_deliveries_order" ON "commerce"."order_deliveries" ("order_id");--> statement-breakpoint
ALTER TABLE "commerce"."order_deliveries" ADD CONSTRAINT "order_deliveries_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ADD CONSTRAINT "order_packages_order_delivery_id_order_deliveries_id_fkey" FOREIGN KEY ("order_delivery_id") REFERENCES "commerce"."order_deliveries"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_zjKcdKTDFhdS_fkey" FOREIGN KEY ("order_delivery_id") REFERENCES "commerce"."order_deliveries"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_deliveries" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."order_deliveries" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."order_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."order_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."order_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."order_deliveries" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."order_deliveries" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."order_deliveries" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));