CREATE TYPE "commerce"."valuation_run_method" AS ENUM('FIFO', 'LOWEST_VALUE');--> statement-breakpoint
ALTER TYPE "commerce"."cost_source_type" ADD VALUE 'OUTBOUND_DELIVERY';--> statement-breakpoint
ALTER TYPE "commerce"."valuation_change_kind" ADD VALUE 'ISSUE';--> statement-breakpoint
ALTER TYPE "commerce"."valuation_change_kind" ADD VALUE 'RETURN';--> statement-breakpoint
CREATE TABLE "commerce"."legal_entity_valuation_settings" (
	"legal_entity_id" uuid PRIMARY KEY DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"default_price_control" "commerce"."price_control" DEFAULT 'MOVING_AVERAGE'::"commerce"."price_control" NOT NULL,
	"reports_fifo" boolean DEFAULT false NOT NULL,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."legal_entity_valuation_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."valuation_run_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"valuation_run_id" uuid NOT NULL,
	"inventory_item_site_id" uuid NOT NULL,
	"on_hand" numeric(12,3) NOT NULL,
	"book_value" bigint NOT NULL,
	"run_value" bigint NOT NULL,
	"uncovered_quantity" numeric(12,3) DEFAULT '0' NOT NULL,
	CONSTRAINT "uq_valuation_run_items" UNIQUE("valuation_run_id","inventory_item_site_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."valuation_run_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."valuation_runs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"method" "commerce"."valuation_run_method" NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"item_count" integer DEFAULT 0 NOT NULL,
	"book_value" bigint DEFAULT 0 NOT NULL,
	"run_value" bigint DEFAULT 0 NOT NULL,
	"run_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."valuation_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_ledger" ADD COLUMN "value" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_site_valuation_changes" ADD COLUMN "value_after" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD COLUMN "valued_per_batch" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD COLUMN "stock_value" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_valuation_runs_site" ON "commerce"."valuation_runs" ("site_id","created_at");--> statement-breakpoint
ALTER TABLE "commerce"."valuation_run_items" ADD CONSTRAINT "valuation_run_items_valuation_run_id_valuation_runs_id_fkey" FOREIGN KEY ("valuation_run_id") REFERENCES "commerce"."valuation_runs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."valuation_run_items" ADD CONSTRAINT "valuation_run_items_ujOwtwiHSS3V_fkey" FOREIGN KEY ("inventory_item_site_id") REFERENCES "commerce"."inventory_item_sites"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD CONSTRAINT "inventory_item_sites_stock_value_chk" CHECK ("stock_value" >= 0);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD CONSTRAINT "inventory_item_sites_valued_per_batch_chk" CHECK (not "valued_per_batch" or "price_control" = 'MOVING_AVERAGE');--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."legal_entity_valuation_settings" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."legal_entity_valuation_settings" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."legal_entity_valuation_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."legal_entity_valuation_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."legal_entity_valuation_settings" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."legal_entity_valuation_settings" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."legal_entity_valuation_settings" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."valuation_run_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."valuation_run_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.valuation_runs o where o.id = valuation_run_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."valuation_run_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.valuation_runs o where o.id = valuation_run_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."valuation_run_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.valuation_runs o where o.id = valuation_run_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."valuation_run_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.valuation_runs o where o.id = valuation_run_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."valuation_runs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."valuation_runs" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));