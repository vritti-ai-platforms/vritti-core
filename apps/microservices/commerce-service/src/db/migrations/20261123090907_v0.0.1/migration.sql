CREATE TABLE "commerce"."purchase_order_schedule_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_order_item_id" uuid NOT NULL,
	"purchase_item_allocation_id" uuid,
	"delivery_date" date NOT NULL,
	"uom_qty" numeric(12,3) NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"cancelled_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_order_schedule_lines_item_allocation" UNIQUE NULLS NOT DISTINCT("purchase_order_item_id","purchase_item_allocation_id"),
	CONSTRAINT "purchase_order_schedule_lines_qty_chk" CHECK ("primary_uom_qty" > 0 AND "uom_qty" > 0 AND "cancelled_primary_qty" BETWEEN 0 AND "primary_uom_qty")
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_schedule_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."purchase_suppliers";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."purchase_suppliers";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."purchase_suppliers";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."purchase_suppliers";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."purchase_suppliers";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" DROP CONSTRAINT "purchase_item_allocations_4C8OA4Ebv9qA_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" DROP CONSTRAINT "purchase_item_allocations_axewgZ5DYv8Q_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" DROP CONSTRAINT "goods_receipts_purchase_id_purchases_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" DROP CONSTRAINT "inbound_deliveries_purchase_id_purchases_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" DROP CONSTRAINT "purchase_orders_purchase_id_purchases_id_fkey";--> statement-breakpoint
DROP TABLE "commerce"."purchase_suppliers";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" DROP CONSTRAINT "uq_purchase_order_items_po_item_uom";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" DROP CONSTRAINT "uq_purchase_item_allocations_item_supplier";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" DROP CONSTRAINT "uq_purchase_item_allocations_po_item";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" DROP CONSTRAINT "inbound_deliveries_source_purchase_chk";--> statement-breakpoint
DROP INDEX "commerce"."idx_purchase_orders_purchase";--> statement-breakpoint
DROP INDEX "commerce"."idx_goods_receipts_purchase";--> statement-breakpoint
DROP INDEX "commerce"."idx_inbound_deliveries_purchase";--> statement-breakpoint
DROP INDEX "commerce"."idx_purchase_item_allocations_supplier";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD COLUMN "supplier_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD COLUMN "released_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD COLUMN "released_by" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "purchase_type" "commerce"."purchase_type" DEFAULT 'STANDARD'::"commerce"."purchase_type" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "approval_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "approval_threshold" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "quality_check_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "send_requested_by" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "send_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "approved_by" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "rejected_by" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "rejected_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD COLUMN "receiving_closed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD COLUMN "close_reason" text;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" DROP COLUMN "purchase_supplier_id";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" DROP COLUMN "purchase_order_item_id";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" DROP COLUMN "purchase_id";--> statement-breakpoint
ALTER TABLE "commerce"."purchases" DROP COLUMN "submitted_at";--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" DROP COLUMN "purchase_id";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" DROP COLUMN "purchase_id";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "uq_purchase_order_items_po_item_price" UNIQUE NULLS NOT DISTINCT("purchase_order_id","inventory_item_id","uom_id","unit_price","scheme_buy_qty","scheme_free_qty");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_schedule_lines_allocation" ON "commerce"."purchase_order_schedule_lines" ("purchase_item_allocation_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_schedule_lines_item" ON "commerce"."purchase_order_schedule_lines" ("purchase_order_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchase_orders_open_draft" ON "commerce"."purchase_orders" ("organization_id","site_id","supplier_id","currency_code") WHERE "status" = 'DRAFT';--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD CONSTRAINT "purchase_item_allocations_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_schedule_lines" ADD CONSTRAINT "purchase_order_schedule_lines_61qaYSyhoqkD_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_schedule_lines" ADD CONSTRAINT "purchase_order_schedule_lines_1cwzbSlXopPV_fkey" FOREIGN KEY ("purchase_item_allocation_id") REFERENCES "commerce"."purchase_item_allocations"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_order_schedule_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchase_order_items p where p.id = purchase_order_item_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
DROP TYPE "commerce"."purchase_leg_status";--> statement-breakpoint
DROP TYPE "commerce"."purchase_leg_step";