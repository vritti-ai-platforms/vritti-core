CREATE TYPE "commerce"."purchase_invoice_matching" AS ENUM('GOODS_RECEIPT', 'PURCHASE_ORDER');--> statement-breakpoint
CREATE TYPE "commerce"."receipt_delivery_completion" AS ENUM('AUTOMATIC', 'COMPLETED', 'MORE_EXPECTED');--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD COLUMN "delivery_completion" "commerce"."receipt_delivery_completion" DEFAULT 'AUTOMATIC'::"commerce"."receipt_delivery_completion" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "under_delivery_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "over_delivery_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "unlimited_over_delivery" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "delivery_completed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "invoice_matching" "commerce"."purchase_invoice_matching" DEFAULT 'GOODS_RECEIPT'::"commerce"."purchase_invoice_matching" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "final_invoice" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD COLUMN "is_refused" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD COLUMN "under_delivery_tolerance_pct" numeric(5,2);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD COLUMN "over_delivery_tolerance_pct" numeric(5,2);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD COLUMN "unlimited_over_delivery" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "invoice_matching" "commerce"."purchase_invoice_matching" DEFAULT 'GOODS_RECEIPT'::"commerce"."purchase_invoice_matching" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "under_delivery_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "over_delivery_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "unlimited_over_delivery" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "purchase_order_items_delivery_tolerances_chk" CHECK ("under_delivery_tolerance_pct" BETWEEN 0 AND 100 AND "over_delivery_tolerance_pct" >= 0);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_refused_chk" CHECK (NOT "is_refused" OR ("line_type" = 'ITEM' AND "goods_receipt_item_id" IS NULL));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD CONSTRAINT "supplier_item_purchasing_data_under_delivery_chk" CHECK ("under_delivery_tolerance_pct" between 0 and 100);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD CONSTRAINT "supplier_item_purchasing_data_over_delivery_chk" CHECK ("over_delivery_tolerance_pct" >= 0 and not ("unlimited_over_delivery" and "over_delivery_tolerance_pct" is not null));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_delivery_tolerances_chk" CHECK ("under_delivery_tolerance_pct" BETWEEN 0 AND 100 AND "over_delivery_tolerance_pct" >= 0);--> statement-breakpoint
UPDATE "commerce"."purchase_order_items" AS "line" SET "delivery_completed" = true FROM "commerce"."purchase_orders" AS "po" WHERE "po"."id" = "line"."purchase_order_id" AND "po"."supplying_site_id" IS NULL AND "po"."status" IN ('SENT', 'CONFIRMED', 'DELIVERY_COMPLETED') AND "line"."received_primary_qty" - "line"."returned_primary_qty" >= "line"."primary_uom_qty" + "line"."free_primary_qty" - "line"."cancelled_primary_qty";
