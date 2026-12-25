CREATE TYPE "commerce"."price_control" AS ENUM('STANDARD', 'MOVING_AVERAGE');--> statement-breakpoint
CREATE TYPE "commerce"."valuation_change_kind" AS ENUM('RECEIPT', 'INVOICE_DIFFERENCE', 'MANUAL', 'MIGRATION');--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_site_valuation_changes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"inventory_item_site_id" uuid NOT NULL,
	"kind" "commerce"."valuation_change_kind" NOT NULL,
	"on_hand_before" numeric(12,3) NOT NULL,
	"quantity" numeric(12,3),
	"value" bigint,
	"price_before" bigint,
	"price_after" bigint NOT NULL,
	"price_difference" bigint DEFAULT 0 NOT NULL,
	"uncovered_difference" bigint DEFAULT 0 NOT NULL,
	"source_type" "commerce"."cost_source_type",
	"source_id" uuid,
	"changed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_item_site_valuation_changes_price_chk" CHECK ("price_after" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_site_valuation_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD COLUMN "price_control" "commerce"."price_control" DEFAULT 'MOVING_AVERAGE'::"commerce"."price_control" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD COLUMN "valuation_price" bigint;--> statement-breakpoint
CREATE INDEX "idx_item_site_valuation_changes_item_site" ON "commerce"."inventory_item_site_valuation_changes" ("inventory_item_site_id","created_at");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_site_valuation_changes" ADD CONSTRAINT "inventory_item_site_valuation_changes_0X7QHRbMYyC5_fkey" FOREIGN KEY ("inventory_item_site_id") REFERENCES "commerce"."inventory_item_sites"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD CONSTRAINT "inventory_item_sites_valuation_price_chk" CHECK ("valuation_price" is null or "valuation_price" > 0);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_site_valuation_changes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inventory_item_site_valuation_changes" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));