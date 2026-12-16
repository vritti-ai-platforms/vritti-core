ALTER TABLE "commerce"."e_way_bill_thresholds" RENAME TO "transport_document_rules";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" RENAME COLUMN "hsn_code" TO "commodity_code";--> statement-breakpoint
ALTER TABLE "commerce"."orders" RENAME COLUMN "shipment_pincode" TO "shipment_postal_code";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" RENAME COLUMN "hsn_code" TO "commodity_code";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" RENAME COLUMN "irn" TO "e_invoice_reference";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" RENAME COLUMN "ack_number" TO "e_invoice_ack_number";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" RENAME COLUMN "ack_date" TO "e_invoice_ack_date";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" RENAME COLUMN "e_way_bill_number" TO "transport_document_number";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" RENAME COLUMN "e_way_bill_date" TO "transport_document_date";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" RENAME COLUMN "e_way_bill_valid_until" TO "transport_document_valid_until";--> statement-breakpoint
ALTER TABLE "commerce"."transport_document_rules" DROP CONSTRAINT "uq_e_way_bill_thresholds_org_jurisdiction";--> statement-breakpoint
ALTER TABLE "commerce"."transport_document_rules" DROP CONSTRAINT "e_way_bill_thresholds_threshold_chk";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" DROP CONSTRAINT "stock_transfer_issues_e_way_bill_chk";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" DROP CONSTRAINT "stock_transfer_issues_challan_invoice_chk";--> statement-breakpoint
ALTER TABLE "commerce"."transport_document_rules" ADD COLUMN "country_code" varchar(2) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."transport_document_rules" ADD COLUMN "document_name" varchar(100) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD COLUMN "transport_document_name" varchar(100);--> statement-breakpoint
ALTER TABLE "commerce"."transport_document_rules" ALTER COLUMN "jurisdiction_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ALTER COLUMN "transport_document_number" SET DATA TYPE varchar(50) USING "transport_document_number"::varchar(50);--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ALTER COLUMN "transporter_id" SET DATA TYPE varchar(50) USING "transporter_id"::varchar(50);--> statement-breakpoint
ALTER TABLE "commerce"."transport_document_rules" ADD CONSTRAINT "uq_transport_document_rules_org_jurisdiction" UNIQUE NULLS NOT DISTINCT("organization_id","country_code","jurisdiction_id");--> statement-breakpoint
ALTER TABLE "commerce"."transport_document_rules" ADD CONSTRAINT "transport_document_rules_threshold_chk" CHECK ("threshold" >= 0);--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD CONSTRAINT "stock_transfer_issues_transport_document_chk" CHECK (("transport_document_number" is null) = ("transport_document_name" is null) and ("transport_document_number" is not null or ("transport_document_date" is null and "transport_document_valid_until" is null)));--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD CONSTRAINT "stock_transfer_issues_invoice_document_chk" CHECK ("document_type" = 'TAX_INVOICE' or "sales_invoice_id" is null);