CREATE TYPE "commerce"."uom_size_kind" AS ENUM('FIXED', 'PIECES_BY_BATCH', 'CONTENT_BY_BATCH');--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_lot_uom_sizes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"lot_id" uuid NOT NULL,
	"uom_id" uuid NOT NULL,
	"uom_qty" numeric(12,3) NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_item_lot_uom_sizes_lot_uom" UNIQUE("lot_id","uom_id"),
	CONSTRAINT "inventory_item_lot_uom_sizes_qty_chk" CHECK ("uom_qty" > 0 AND "primary_uom_qty" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_lot_uom_sizes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ADD COLUMN "pack_qty" integer;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lines" ADD COLUMN "pack_qty" integer;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ADD COLUMN "uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ADD COLUMN "uom_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ADD COLUMN "primary_uom_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."inbound_delivery_line_quants" ADD COLUMN "pack_qty" integer;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_ledger" ADD COLUMN "pack_qty" integer;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD COLUMN "pack_qty" integer;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD COLUMN "reserved_pack_qty" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD COLUMN "size_kind" "commerce"."uom_size_kind" DEFAULT 'FIXED'::"commerce"."uom_size_kind" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD COLUMN "tolerance_percent" numeric(5,2);--> statement-breakpoint
ALTER TABLE "commerce"."order_item_components" ADD COLUMN "usual_stock_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "refund_due_amount" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_items" ADD COLUMN "pack_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD COLUMN "content_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD COLUMN "content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "content_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "content_uom_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "content_primary_uom_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "source_content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ADD COLUMN "pack_qty" integer;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ADD COLUMN "uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ADD COLUMN "uom_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ADD COLUMN "primary_uom_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD COLUMN "content_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD COLUMN "content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD COLUMN "content_qty" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_price_scales" ADD COLUMN "content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD COLUMN "content_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD COLUMN "content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_item_scales" ADD COLUMN "content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD COLUMN "content_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD COLUMN "content_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" DROP CONSTRAINT "uq_purchase_order_items_po_item_price";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "uq_purchase_order_items_po_item_price" UNIQUE NULLS NOT DISTINCT("purchase_order_id","inventory_item_id","uom_id","mrp_id","unit_price","content_unit_price","scheme_buy_qty","scheme_free_qty");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_lot_uom_sizes_uom" ON "commerce"."inventory_item_lot_uom_sizes" ("uom_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_iiuc_item_by_batch" ON "commerce"."inventory_item_uom_conversions" ("inventory_item_id") WHERE "size_kind" <> 'FIXED';--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ADD CONSTRAINT "goods_receipt_lots_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_lot_uom_sizes" ADD CONSTRAINT "inventory_item_lot_uom_sizes_lot_id_inventory_item_lots_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "commerce"."inventory_item_lots"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_lot_uom_sizes" ADD CONSTRAINT "inventory_item_lot_uom_sizes_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_items" ADD CONSTRAINT "outbound_delivery_items_pack_uom_id_uom_id_fkey" FOREIGN KEY ("pack_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD CONSTRAINT "purchase_item_allocations_content_uom_id_uom_id_fkey" FOREIGN KEY ("content_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "purchase_order_items_content_uom_id_uom_id_fkey" FOREIGN KEY ("content_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ADD CONSTRAINT "stock_adjustment_lots_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_content_uom_id_uom_id_fkey" FOREIGN KEY ("content_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD CONSTRAINT "supplier_item_prices_content_uom_id_uom_id_fkey" FOREIGN KEY ("content_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD CONSTRAINT "supplier_quotation_items_content_uom_id_uom_id_fkey" FOREIGN KEY ("content_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ADD CONSTRAINT "goods_receipt_lots_size_chk" CHECK (("uom_id" IS NULL AND "uom_qty" IS NULL AND "primary_uom_qty" IS NULL)
        OR ("uom_id" IS NOT NULL AND "uom_qty" > 0 AND "primary_uom_qty" > 0));--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD CONSTRAINT "inventory_item_quants_pack_chk" CHECK (("pack_uom_id" IS NULL) = ("pack_qty" IS NULL)
        AND ("pack_qty" IS NULL OR ("pack_qty" > 0) = ("quantity" > 0)));--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD CONSTRAINT "inventory_item_uom_conversions_tolerance_chk" CHECK ("tolerance_percent" IS NULL
        OR ("size_kind" <> 'FIXED' AND "tolerance_percent" >= 0 AND "tolerance_percent" <= 100));--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_refund_due_chk" CHECK ("refund_due_amount" >= 0);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD CONSTRAINT "purchase_item_allocations_content_price_chk" CHECK (("content_uom_id" IS NULL) = ("content_unit_price" IS NULL) AND ("content_unit_price" IS NULL OR "content_unit_price" > 0));--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "purchase_order_items_content_price_chk" CHECK (("content_uom_id" IS NULL AND "content_unit_price" IS NULL AND "content_uom_qty" IS NULL AND "content_primary_uom_qty" IS NULL AND "source_content_unit_price" IS NULL)
        OR ("content_uom_id" IS NOT NULL AND "content_unit_price" > 0 AND "content_uom_qty" > 0 AND "content_primary_uom_qty" > 0));--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ADD CONSTRAINT "stock_adjustment_lots_size_chk" CHECK (("uom_id" IS NULL AND "uom_qty" IS NULL AND "primary_uom_qty" IS NULL)
        OR ("uom_id" IS NOT NULL AND "uom_qty" > 0 AND "primary_uom_qty" > 0));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_content_price_chk" CHECK (("content_uom_id" IS NULL AND "content_unit_price" IS NULL AND "content_qty" IS NULL)
        OR ("content_uom_id" IS NOT NULL AND "content_unit_price" > 0 AND "content_qty" >= 0 AND "line_type" = 'ITEM'));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD CONSTRAINT "supplier_item_prices_content_price_chk" CHECK (("content_uom_id" IS NULL) = ("content_unit_price" IS NULL) AND ("content_unit_price" IS NULL OR "content_unit_price" > 0));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD CONSTRAINT "supplier_quotation_items_content_price_chk" CHECK (("content_uom_id" IS NULL) = ("content_unit_price" IS NULL) AND ("content_unit_price" IS NULL OR "content_unit_price" > 0));--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" DROP CONSTRAINT "chk_iiuc_size_exact", ADD CONSTRAINT "chk_iiuc_size_exact" CHECK ("size_kind" <> 'FIXED' OR ("primary_uom_qty"::bigint * 1000) % "uom_qty" = 0);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_lot_uom_sizes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));