CREATE TYPE "commerce"."supplier_billing_document_type" AS ENUM('INVOICE', 'CREDIT_NOTE', 'DEBIT_NOTE', 'DOWN_PAYMENT_REQUEST');--> statement-breakpoint
ALTER TYPE "commerce"."supplier_invoice_hold_code" RENAME TO "supplier_billing_hold_code";--> statement-breakpoint
ALTER TYPE "commerce"."supplier_invoice_hold_status" RENAME TO "supplier_billing_hold_status";--> statement-breakpoint
ALTER TYPE "commerce"."supplier_invoice_line_type" RENAME TO "supplier_billing_line_type";--> statement-breakpoint
ALTER TYPE "commerce"."supplier_invoice_payment_status" RENAME TO "supplier_billing_payment_status";--> statement-breakpoint
ALTER TYPE "commerce"."supplier_invoice_source" RENAME TO "supplier_billing_source";--> statement-breakpoint
ALTER TYPE "commerce"."supplier_invoice_status" RENAME TO "supplier_billing_status";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_invoices" RENAME TO "supplier_billing";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_invoice_holds" RENAME TO "supplier_billing_holds";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_invoice_lines" RENAME TO "supplier_billing_lines";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" DROP CONSTRAINT "supplier_enrollments_HA62T4kyr6do_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" RENAME COLUMN "invoice_number" TO "document_number";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" RENAME COLUMN "invoice_date" TO "document_date";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_holds" RENAME COLUMN "supplier_invoice_id" TO "supplier_billing_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_holds" RENAME COLUMN "supplier_invoice_line_id" TO "supplier_billing_line_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" RENAME COLUMN "supplier_invoice_id" TO "supplier_billing_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" DROP CONSTRAINT "uq_supplier_invoices_supplier_number";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_holds" RENAME CONSTRAINT "supplier_invoice_holds_release_chk" TO "supplier_billing_holds_release_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" RENAME CONSTRAINT "supplier_invoice_lines_item_chk" TO "supplier_billing_lines_item_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" RENAME CONSTRAINT "supplier_invoice_lines_charge_chk" TO "supplier_billing_lines_charge_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" RENAME CONSTRAINT "supplier_invoice_lines_receipt_chk" TO "supplier_billing_lines_receipt_chk";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_invoices_site" RENAME TO "idx_supplier_billing_site";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_invoices_supplier" RENAME TO "idx_supplier_billing_supplier";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_invoice_holds_invoice" RENAME TO "idx_supplier_billing_holds_invoice";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_invoice_lines_invoice" RENAME TO "idx_supplier_billing_lines_invoice";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_invoice_lines_po_item" RENAME TO "idx_supplier_billing_lines_po_item";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_invoice_lines_gr_item" RENAME TO "idx_supplier_billing_lines_gr_item";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_invoice_lines_gr_lot" RENAME TO "idx_supplier_billing_lines_gr_lot";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD COLUMN "document_type" "commerce"."supplier_billing_document_type" DEFAULT 'INVOICE'::"commerce"."supplier_billing_document_type" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD COLUMN "corrects_billing_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD COLUMN "settles_billing_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD COLUMN "purchase_order_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_costs" ALTER COLUMN "source_type" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ALTER COLUMN "source_type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "commerce"."cost_source_type";--> statement-breakpoint
CREATE TYPE "commerce"."cost_source_type" AS ENUM('GOODS_RECEIPT', 'STOCK_ADJUSTMENT', 'STOCK_TRANSFER', 'MANUAL_ADJUSTMENT', 'SUPPLIER_BILLING');--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_costs" ALTER COLUMN "source_type" SET DATA TYPE "commerce"."cost_source_type" USING "source_type"::"commerce"."cost_source_type";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ALTER COLUMN "source_type" SET DATA TYPE "commerce"."cost_source_type" USING "source_type"::"commerce"."cost_source_type";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ALTER COLUMN "source" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ALTER COLUMN "source" DROP DEFAULT;--> statement-breakpoint
DROP TYPE "commerce"."inbound_delivery_source";--> statement-breakpoint
CREATE TYPE "commerce"."inbound_delivery_source" AS ENUM('ANNOUNCED', 'GOODS_RECEIPT', 'SUPPLIER_BILLING');--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ALTER COLUMN "source" SET DATA TYPE "commerce"."inbound_delivery_source" USING "source"::"commerce"."inbound_delivery_source";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ALTER COLUMN "source" SET DEFAULT 'ANNOUNCED'::"commerce"."inbound_delivery_source";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" DROP COLUMN "default_receipt_location_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_holds" RENAME CONSTRAINT "uq_supplier_invoice_holds_invoice_line_code" TO "uq_supplier_billing_holds_invoice_line_code";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "uq_supplier_billing_supplier_type_number" UNIQUE("supplier_id","document_type","document_number");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_corrects" ON "commerce"."supplier_billing" ("corrects_billing_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_settles" ON "commerce"."supplier_billing" ("settles_billing_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_purchase_order" ON "commerce"."supplier_billing" ("purchase_order_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_corrects_billing_id_supplier_billing_id_fkey" FOREIGN KEY ("corrects_billing_id") REFERENCES "commerce"."supplier_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_settles_billing_id_supplier_billing_id_fkey" FOREIGN KEY ("settles_billing_id") REFERENCES "commerce"."supplier_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_purchase_order_id_purchase_orders_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "commerce"."purchase_orders"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_corrects_chk" CHECK (("corrects_billing_id" IS NOT NULL) = ("document_type" IN ('CREDIT_NOTE', 'DEBIT_NOTE')));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_settles_chk" CHECK ("settles_billing_id" IS NULL OR "document_type" = 'CREDIT_NOTE');--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_purchase_order_chk" CHECK (("purchase_order_id" IS NOT NULL) = ("document_type" = 'DOWN_PAYMENT_REQUEST'));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_billing_holds" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing_holds" TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing_holds" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing_holds" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_billing_lines" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing_lines" TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing_lines" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing_lines" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));