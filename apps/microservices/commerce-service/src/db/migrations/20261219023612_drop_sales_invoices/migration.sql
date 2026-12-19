ALTER TYPE "commerce"."inbound_delivery_source" ADD VALUE 'SHIPPED';--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."sales_invoice_line_taxes";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."sales_invoice_line_taxes";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."sales_invoice_line_taxes";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."sales_invoice_line_taxes";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."sales_invoice_line_taxes";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."sales_invoice_lines";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."sales_invoice_lines";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."sales_invoice_lines";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."sales_invoice_lines";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."sales_invoice_lines";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."sales_invoice_payments";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."sales_invoice_payments";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."sales_invoice_payments";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."sales_invoice_payments";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."sales_invoice_payments";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "reach_read_po_sg" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "reach_read_org" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."sales_invoices";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."sales_invoices";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_line_taxes" DROP CONSTRAINT "sales_invoice_line_taxes_NtZu1TRCbT3y_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" DROP CONSTRAINT "sales_invoice_lines_sales_invoice_id_sales_invoices_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_payments" DROP CONSTRAINT "sales_invoice_payments_sales_invoice_id_sales_invoices_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" DROP CONSTRAINT "supplier_billing_sales_invoice_id_sales_invoices_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" DROP CONSTRAINT "supplier_billing_payments_CK8PO2DD1sfD_fkey";--> statement-breakpoint
DROP TABLE "commerce"."sales_invoice_line_taxes";--> statement-breakpoint
DROP TABLE "commerce"."sales_invoice_lines";--> statement-breakpoint
DROP TABLE "commerce"."sales_invoice_payments";--> statement-breakpoint
DROP TABLE "commerce"."sales_invoices";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" DROP CONSTRAINT "uq_supplier_billing_sales_invoice";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" DROP CONSTRAINT "uq_supplier_billing_payments_sales_invoice_payment";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ADD COLUMN "order_delivery_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" DROP COLUMN "sales_invoice_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" DROP COLUMN "sales_invoice_payment_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ALTER COLUMN "payment_term_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ALTER COLUMN "due_date" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ALTER COLUMN "payment_status" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ADD CONSTRAINT "uq_inbound_deliveries_order_delivery" UNIQUE("order_delivery_id");--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ADD CONSTRAINT "inbound_deliveries_order_delivery_id_order_deliveries_id_fkey" FOREIGN KEY ("order_delivery_id") REFERENCES "commerce"."order_deliveries"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ADD CONSTRAINT "inbound_deliveries_shipped_chk" CHECK (("source"::text = 'SHIPPED') = ("order_delivery_id" is not null));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_payment_chk" CHECK (("payment_term_id" is null) = ("due_date" is null) and ("payment_term_id" is null) = ("payment_status" is null) and ("payment_term_id" is not null or "source"::text = 'INTERCOMPANY'));--> statement-breakpoint
DROP TYPE "commerce"."sales_invoice_document_type";--> statement-breakpoint
DROP TYPE "commerce"."sales_invoice_payment_status";--> statement-breakpoint
DROP TYPE "commerce"."sales_invoice_source_type";