CREATE TYPE "commerce"."sales_invoice_payment_status" AS ENUM('UNPAID', 'PARTIAL', 'PAID');--> statement-breakpoint
CREATE TYPE "commerce"."settlement_method" AS ENUM('BANK_TRANSFER', 'NETTING');--> statement-breakpoint
CREATE TYPE "commerce"."stock_transfer_loss_bearer" AS ENUM('SUPPLYING', 'RECEIVING');--> statement-breakpoint
ALTER TYPE "commerce"."sales_invoice_source_type" ADD VALUE 'STOCK_TRANSFER_RECEIPT';--> statement-breakpoint
CREATE TABLE "commerce"."sales_invoice_payments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_invoice_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"payment_date" date NOT NULL,
	"method" "commerce"."settlement_method" NOT NULL,
	"reference" varchar(100),
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sales_invoice_payments_amount_chk" CHECK ("amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_billing_payments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"supplier_billing_id" uuid NOT NULL,
	"sales_invoice_payment_id" uuid CONSTRAINT "uq_supplier_billing_payments_sales_invoice_payment" UNIQUE,
	"amount" bigint NOT NULL,
	"payment_date" date NOT NULL,
	"method" "commerce"."settlement_method" NOT NULL,
	"reference" varchar(100),
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_billing_payments_amount_chk" CHECK ("amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."party_tax_registrations" ADD COLUMN "e_invoicing_required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD COLUMN "corrects_line_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD COLUMN "stock_transfer_item_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD COLUMN "corrects_invoice_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD COLUMN "payment_status" "commerce"."sales_invoice_payment_status";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD COLUMN "e_invoice_required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD COLUMN "reversed_by" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD COLUMN "reversed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD COLUMN "reversal_reason" text;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" ADD COLUMN "loss_borne_by" "commerce"."stock_transfer_loss_bearer";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" DROP CONSTRAINT "uq_sales_invoices_source";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "uq_sales_invoices_source" UNIQUE NULLS NOT DISTINCT("document_type","source_type","source_id","corrects_invoice_id");--> statement-breakpoint
CREATE INDEX "idx_sales_invoice_lines_corrects" ON "commerce"."sales_invoice_lines" ("corrects_line_id");--> statement-breakpoint
CREATE INDEX "idx_sales_invoice_lines_transfer_item" ON "commerce"."sales_invoice_lines" ("stock_transfer_item_id");--> statement-breakpoint
CREATE INDEX "idx_sales_invoice_payments_invoice" ON "commerce"."sales_invoice_payments" ("sales_invoice_id");--> statement-breakpoint
CREATE INDEX "idx_sales_invoices_buyer_le_date" ON "commerce"."sales_invoices" ("buyer_legal_entity_id","invoice_date");--> statement-breakpoint
CREATE INDEX "idx_sales_invoices_corrects" ON "commerce"."sales_invoices" ("corrects_invoice_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_payments_billing" ON "commerce"."supplier_billing_payments" ("supplier_billing_id");--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_6xKMj1cRi4di_fkey" FOREIGN KEY ("corrects_line_id") REFERENCES "commerce"."sales_invoice_lines"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_wLYHG4PrF5BT_fkey" FOREIGN KEY ("stock_transfer_item_id") REFERENCES "commerce"."stock_transfer_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_payments" ADD CONSTRAINT "sales_invoice_payments_sales_invoice_id_sales_invoices_id_fkey" FOREIGN KEY ("sales_invoice_id") REFERENCES "commerce"."sales_invoices"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "sales_invoices_corrects_invoice_id_sales_invoices_id_fkey" FOREIGN KEY ("corrects_invoice_id") REFERENCES "commerce"."sales_invoices"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" ADD CONSTRAINT "supplier_billing_payments_dHybpwaGFn52_fkey" FOREIGN KEY ("supplier_billing_id") REFERENCES "commerce"."supplier_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" ADD CONSTRAINT "supplier_billing_payments_CK8PO2DD1sfD_fkey" FOREIGN KEY ("sales_invoice_payment_id") REFERENCES "commerce"."sales_invoice_payments"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "sales_invoices_corrects_chk" CHECK (("corrects_invoice_id" is not null) = ("document_type" = 'CREDIT_NOTE'));--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "sales_invoices_payment_status_chk" CHECK (("payment_status" is not null) = ("payment_term_id" is not null));--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "sales_invoices_e_invoice_chk" CHECK (("e_invoice_reference" is null) = ("e_invoice_ack_number" is null) and ("e_invoice_reference" is null) = ("e_invoice_ack_date" is null));--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD CONSTRAINT "stock_transfer_issues_reversal_chk" CHECK (("reversed_at" is null) = ("reversed_by" is null) and ("reversed_at" is null) = ("reversal_reason" is null));--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" ADD CONSTRAINT "stock_transfer_receipt_lines_loss_chk" CHECK ("loss_borne_by" is null or "line_type" = 'WRITTEN_OFF');--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."sales_invoice_payments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."sales_invoice_payments" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."sales_invoice_payments" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."sales_invoice_payments" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."sales_invoice_payments" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_billing_payments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_billing_payments" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_billing_payments" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_billing_payments" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_billing_payments" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."sales_invoices" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or (cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null and buyer_legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
ALTER POLICY "reach_read_le" ON "commerce"."sales_invoices" TO "vritti_ws_le" USING (((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)))) or ((cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null and buyer_legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."stock_transfers" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or (cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null and supplying_legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
ALTER POLICY "reach_read_le" ON "commerce"."stock_transfers" TO "vritti_ws_le" USING (((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)))) or ((cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null and supplying_legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))));