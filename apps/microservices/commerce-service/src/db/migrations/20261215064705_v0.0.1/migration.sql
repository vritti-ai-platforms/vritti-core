CREATE TYPE "commerce"."sales_invoice_document_type" AS ENUM('INVOICE', 'CREDIT_NOTE');--> statement-breakpoint
CREATE TYPE "commerce"."sales_invoice_source_type" AS ENUM('STOCK_TRANSFER_ISSUE');--> statement-breakpoint
CREATE TYPE "commerce"."stock_transfer_document_type" AS ENUM('DELIVERY_CHALLAN', 'TAX_INVOICE');--> statement-breakpoint
CREATE TYPE "commerce"."stock_transfer_receipt_line_type" AS ENUM('RECEIVED', 'WRITTEN_OFF');--> statement-breakpoint
ALTER TYPE "commerce"."location_role" ADD VALUE 'TRANSIT';--> statement-breakpoint
CREATE SEQUENCE "commerce"."stock_transfer_issue_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."stock_transfer_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."stock_transfer_receipt_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "commerce"."e_way_bill_thresholds" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"jurisdiction_id" uuid NOT NULL,
	"threshold" bigint NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_e_way_bill_thresholds_org_jurisdiction" UNIQUE("organization_id","jurisdiction_id"),
	CONSTRAINT "e_way_bill_thresholds_threshold_chk" CHECK ("threshold" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."e_way_bill_thresholds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."sales_invoice_line_taxes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_invoice_line_id" uuid NOT NULL,
	"tax_component_id" uuid NOT NULL,
	"component_code" varchar(50) NOT NULL,
	"component_name" varchar(255) NOT NULL,
	"rate" numeric(7,4) NOT NULL,
	"taxable_value" bigint NOT NULL,
	"tax_amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_sales_invoice_line_taxes_line_component" UNIQUE("sales_invoice_line_id","tax_component_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_line_taxes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."sales_invoice_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_invoice_id" uuid NOT NULL,
	"line_number" integer NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"item_name" varchar(255) NOT NULL,
	"item_sku" varchar(100) NOT NULL,
	"hsn_code" varchar(20),
	"uom_id" uuid NOT NULL,
	"uom_symbol" varchar(10) NOT NULL,
	"unit_qty" numeric(12,3) NOT NULL,
	"stock_qty" numeric(12,3) NOT NULL,
	"unit_price" bigint NOT NULL,
	"taxable_value" bigint NOT NULL,
	"tax_amount" bigint NOT NULL,
	"line_total" bigint NOT NULL,
	"tax_class_id" uuid NOT NULL,
	"tax_group_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_sales_invoice_lines_invoice_line" UNIQUE("sales_invoice_id","line_number"),
	CONSTRAINT "sales_invoice_lines_qty_chk" CHECK ("unit_qty" > 0 and "stock_qty" > 0),
	CONSTRAINT "sales_invoice_lines_total_chk" CHECK ("line_total" = "taxable_value" + "tax_amount")
);
--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."sales_invoices" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"document_type" "commerce"."sales_invoice_document_type" DEFAULT 'INVOICE'::"commerce"."sales_invoice_document_type" NOT NULL,
	"source_type" "commerce"."sales_invoice_source_type" NOT NULL,
	"source_id" uuid NOT NULL,
	"invoice_number" varchar(16) NOT NULL,
	"invoice_date" date NOT NULL,
	"seller_registration_id" uuid NOT NULL,
	"buyer_registration_id" uuid NOT NULL,
	"buyer_site_id" uuid NOT NULL,
	"buyer_legal_entity_id" uuid NOT NULL,
	"place_of_supply_jurisdiction_id" uuid,
	"seller_registration_number" varchar(50) NOT NULL,
	"seller_legal_name" varchar(255) NOT NULL,
	"seller_address" jsonb,
	"buyer_registration_number" varchar(50) NOT NULL,
	"buyer_legal_name" varchar(255) NOT NULL,
	"buyer_address" jsonb,
	"currency_code" varchar(3) NOT NULL,
	"subtotal" bigint NOT NULL,
	"tax_amount" bigint NOT NULL,
	"total_amount" bigint NOT NULL,
	"irn" varchar(64),
	"ack_number" varchar(30),
	"ack_date" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_sales_invoices_seller_registration_number" UNIQUE("seller_registration_id","invoice_number"),
	CONSTRAINT "uq_sales_invoices_source" UNIQUE("document_type","source_type","source_id"),
	CONSTRAINT "sales_invoices_total_chk" CHECK ("total_amount" = "subtotal" + "tax_amount")
);
--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_transfer_issue_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"issue_id" uuid NOT NULL,
	"stock_transfer_item_id" uuid NOT NULL,
	"source_quant_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"lot_id" uuid,
	"supplier_id" uuid,
	"stock_qty" numeric(12,3) NOT NULL,
	"unit_cost" bigint NOT NULL,
	"transit_quant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_transfer_issue_lines_qty_chk" CHECK ("stock_qty" > 0),
	CONSTRAINT "stock_transfer_issue_lines_unit_cost_chk" CHECK ("unit_cost" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_transfer_issues" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"stock_transfer_id" uuid NOT NULL,
	"receiving_site_id" uuid NOT NULL,
	"issue_number" varchar(50) NOT NULL,
	"issue_date" date NOT NULL,
	"document_type" "commerce"."stock_transfer_document_type" NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"value" bigint NOT NULL,
	"e_way_bill_number" varchar(20),
	"e_way_bill_date" date,
	"e_way_bill_valid_until" date,
	"vehicle_number" varchar(20),
	"transporter_name" varchar(255),
	"transporter_id" varchar(20),
	"distance_km" integer,
	"sender_address" jsonb NOT NULL,
	"receiver_address" jsonb NOT NULL,
	"sales_invoice_id" uuid,
	"posted_by" uuid NOT NULL,
	"posted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_stock_transfer_issues_org_issue_number" UNIQUE("organization_id","issue_number"),
	CONSTRAINT "stock_transfer_issues_value_chk" CHECK ("value" >= 0),
	CONSTRAINT "stock_transfer_issues_distance_chk" CHECK ("distance_km" is null or "distance_km" > 0),
	CONSTRAINT "stock_transfer_issues_e_way_bill_chk" CHECK ("e_way_bill_number" is not null or ("e_way_bill_date" is null and "e_way_bill_valid_until" is null)),
	CONSTRAINT "stock_transfer_issues_challan_invoice_chk" CHECK ("document_type" = 'TAX_INVOICE' or "sales_invoice_id" is null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_transfer_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"stock_transfer_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"uom_id" uuid NOT NULL,
	"unit_qty" numeric(12,3) NOT NULL,
	"stock_qty" numeric(12,3) NOT NULL,
	"purchase_item_allocation_id" uuid,
	"needed_by" date,
	"cancelled_stock_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"cancel_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_transfer_items_unit_qty_chk" CHECK ("unit_qty" > 0),
	CONSTRAINT "stock_transfer_items_stock_qty_chk" CHECK ("stock_qty" > 0),
	CONSTRAINT "stock_transfer_items_cancelled_chk" CHECK ("cancelled_stock_qty" >= 0 and "cancelled_stock_qty" <= "stock_qty"),
	CONSTRAINT "stock_transfer_items_cancel_reason_chk" CHECK ("cancelled_stock_qty" = 0 or "cancel_reason" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_transfer_receipt_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"receipt_id" uuid NOT NULL,
	"issue_line_id" uuid NOT NULL,
	"line_type" "commerce"."stock_transfer_receipt_line_type" NOT NULL,
	"to_location_id" uuid,
	"quant_id" uuid,
	"stock_qty" numeric(12,3) NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_transfer_receipt_lines_qty_chk" CHECK ("stock_qty" > 0),
	CONSTRAINT "stock_transfer_receipt_lines_type_chk" CHECK (("line_type" = 'RECEIVED' and "to_location_id" is not null and "quant_id" is not null)
        or ("line_type" = 'WRITTEN_OFF' and "to_location_id" is null and "quant_id" is null and "reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_transfer_receipts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"stock_transfer_id" uuid NOT NULL,
	"supplying_site_id" uuid NOT NULL,
	"receipt_number" varchar(50) NOT NULL,
	"receipt_date" date NOT NULL,
	"posted_by" uuid NOT NULL,
	"posted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_stock_transfer_receipts_org_receipt_number" UNIQUE("organization_id","receipt_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" DROP CONSTRAINT "stock_transfers_inventory_item_id_inventory_items_id_fkey";--> statement-breakpoint
DROP INDEX "commerce"."idx_stock_transfers_item";--> statement-breakpoint
DROP INDEX "commerce"."idx_stock_transfers_from_site";--> statement-breakpoint
DROP INDEX "commerce"."idx_stock_transfers_to_site";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "purchasing_group_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "supplier_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "supplying_site_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "supplying_legal_entity_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "transfer_number" varchar(50) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "supplying_registration_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "receiving_registration_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "cancelled_by" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "commerce"."document_counters" ADD CONSTRAINT "document_counters_pkey" PRIMARY KEY("organization_id","counter_key");--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
DROP TYPE "commerce"."stock_transfer_status";--> statement-breakpoint
CREATE TYPE "commerce"."stock_transfer_status" AS ENUM('DRAFT', 'REQUESTED', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ALTER COLUMN "status" SET DATA TYPE "commerce"."stock_transfer_status" USING "status"::"commerce"."stock_transfer_status";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"commerce"."stock_transfer_status";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" DROP COLUMN "inventory_item_id";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" DROP COLUMN "from_site_id";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" DROP COLUMN "to_site_id";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" DROP COLUMN "quantity";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" DROP COLUMN "received_by";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "uq_stock_transfers_org_transfer_number" UNIQUE("organization_id","transfer_number");--> statement-breakpoint
CREATE INDEX "idx_sales_invoice_line_taxes_component" ON "commerce"."sales_invoice_line_taxes" ("tax_component_id");--> statement-breakpoint
CREATE INDEX "idx_sales_invoice_lines_item" ON "commerce"."sales_invoice_lines" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_sales_invoices_site_date" ON "commerce"."sales_invoices" ("site_id","invoice_date");--> statement-breakpoint
CREATE INDEX "idx_sales_invoices_buyer_site_date" ON "commerce"."sales_invoices" ("buyer_site_id","invoice_date");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_issue_lines_issue" ON "commerce"."stock_transfer_issue_lines" ("issue_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_issue_lines_item" ON "commerce"."stock_transfer_issue_lines" ("stock_transfer_item_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_issue_lines_transit_quant" ON "commerce"."stock_transfer_issue_lines" ("transit_quant_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_issues_transfer" ON "commerce"."stock_transfer_issues" ("stock_transfer_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_issues_site" ON "commerce"."stock_transfer_issues" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_issues_receiving_site" ON "commerce"."stock_transfer_issues" ("organization_id","receiving_site_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_issues_sales_invoice" ON "commerce"."stock_transfer_issues" ("sales_invoice_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_items_transfer" ON "commerce"."stock_transfer_items" ("stock_transfer_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_items_item" ON "commerce"."stock_transfer_items" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_items_allocation" ON "commerce"."stock_transfer_items" ("purchase_item_allocation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_stock_transfer_items_manual_item" ON "commerce"."stock_transfer_items" ("stock_transfer_id","inventory_item_id") WHERE "purchase_item_allocation_id" is null;--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_receipt_lines_receipt" ON "commerce"."stock_transfer_receipt_lines" ("receipt_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_receipt_lines_issue_line" ON "commerce"."stock_transfer_receipt_lines" ("issue_line_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_receipts_transfer" ON "commerce"."stock_transfer_receipts" ("stock_transfer_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfer_receipts_site" ON "commerce"."stock_transfer_receipts" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfers_site" ON "commerce"."stock_transfers" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfers_supplying_site" ON "commerce"."stock_transfers" ("organization_id","supplying_site_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfers_purchasing_org" ON "commerce"."stock_transfers" ("organization_id","purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfers_supplier" ON "commerce"."stock_transfers" ("supplier_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_stock_transfers_open_draft" ON "commerce"."stock_transfers" ("organization_id","site_id","supplier_id",coalesce("purchasing_group_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "status" = 'DRAFT';--> statement-breakpoint
ALTER TABLE "commerce"."e_way_bill_thresholds" ADD CONSTRAINT "e_way_bill_thresholds_jurisdiction_id_tax_jurisdictions_id_fkey" FOREIGN KEY ("jurisdiction_id") REFERENCES "commerce"."tax_jurisdictions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_line_taxes" ADD CONSTRAINT "sales_invoice_line_taxes_NtZu1TRCbT3y_fkey" FOREIGN KEY ("sales_invoice_line_id") REFERENCES "commerce"."sales_invoice_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_line_taxes" ADD CONSTRAINT "sales_invoice_line_taxes_IqcDR1NBiqZO_fkey" FOREIGN KEY ("tax_component_id") REFERENCES "commerce"."tax_components"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_sales_invoice_id_sales_invoices_id_fkey" FOREIGN KEY ("sales_invoice_id") REFERENCES "commerce"."sales_invoices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("tax_class_id") REFERENCES "commerce"."tax_classes"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" ADD CONSTRAINT "sales_invoice_lines_tax_group_id_tax_groups_id_fkey" FOREIGN KEY ("tax_group_id") REFERENCES "commerce"."tax_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "sales_invoices_Ckdw5nh9nsg9_fkey" FOREIGN KEY ("seller_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "sales_invoices_iRmb45IEzRFj_fkey" FOREIGN KEY ("buyer_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoices" ADD CONSTRAINT "sales_invoices_bOvW3zukasT2_fkey" FOREIGN KEY ("place_of_supply_jurisdiction_id") REFERENCES "commerce"."tax_jurisdictions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ADD CONSTRAINT "stock_transfer_issue_lines_qyzRyAA7YPLY_fkey" FOREIGN KEY ("issue_id") REFERENCES "commerce"."stock_transfer_issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ADD CONSTRAINT "stock_transfer_issue_lines_hRdYXSpB1BW9_fkey" FOREIGN KEY ("stock_transfer_item_id") REFERENCES "commerce"."stock_transfer_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ADD CONSTRAINT "stock_transfer_issue_lines_dWvXRp5DuCLY_fkey" FOREIGN KEY ("source_quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ADD CONSTRAINT "stock_transfer_issue_lines_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "commerce"."locations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ADD CONSTRAINT "stock_transfer_issue_lines_lot_id_inventory_item_lots_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "commerce"."inventory_item_lots"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ADD CONSTRAINT "stock_transfer_issue_lines_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" ADD CONSTRAINT "stock_transfer_issue_lines_LmAe2pfedH2C_fkey" FOREIGN KEY ("transit_quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD CONSTRAINT "stock_transfer_issues_stock_transfer_id_stock_transfers_id_fkey" FOREIGN KEY ("stock_transfer_id") REFERENCES "commerce"."stock_transfers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" ADD CONSTRAINT "stock_transfer_issues_sales_invoice_id_sales_invoices_id_fkey" FOREIGN KEY ("sales_invoice_id") REFERENCES "commerce"."sales_invoices"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_stock_transfer_id_stock_transfers_id_fkey" FOREIGN KEY ("stock_transfer_id") REFERENCES "commerce"."stock_transfers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_kEY79ByliYnm_fkey" FOREIGN KEY ("purchase_item_allocation_id") REFERENCES "commerce"."purchase_item_allocations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" ADD CONSTRAINT "stock_transfer_receipt_lines_qtdbn9hONFSD_fkey" FOREIGN KEY ("receipt_id") REFERENCES "commerce"."stock_transfer_receipts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" ADD CONSTRAINT "stock_transfer_receipt_lines_TmayAl0UVYkT_fkey" FOREIGN KEY ("issue_line_id") REFERENCES "commerce"."stock_transfer_issue_lines"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" ADD CONSTRAINT "stock_transfer_receipt_lines_to_location_id_locations_id_fkey" FOREIGN KEY ("to_location_id") REFERENCES "commerce"."locations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" ADD CONSTRAINT "stock_transfer_receipt_lines_YxbYCQwACkGR_fkey" FOREIGN KEY ("quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipts" ADD CONSTRAINT "stock_transfer_receipts_QoSABuRrHa4h_fkey" FOREIGN KEY ("stock_transfer_id") REFERENCES "commerce"."stock_transfers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_purchasing_group_id_purchasing_groups_id_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_eiV0qA4hSGxv_fkey" FOREIGN KEY ("supplying_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_Km6r4sBflpX8_fkey" FOREIGN KEY ("receiving_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_other_site_chk" CHECK ("supplying_site_id" <> "site_id");--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_requested_chk" CHECK ("status" = 'DRAFT' or "status" = 'CANCELLED' or "requested_at" is not null);--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_cancelled_chk" CHECK ("status" <> 'CANCELLED' or ("cancelled_at" is not null and "cancel_reason" is not null));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."e_way_bill_thresholds" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."sales_invoice_line_taxes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."sales_invoice_line_taxes" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.sales_invoice_lines p where p.id = sales_invoice_line_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."sales_invoice_line_taxes" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.sales_invoice_lines p join commerce.sales_invoices o on o.id = p.sales_invoice_id where p.id = sales_invoice_line_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."sales_invoice_line_taxes" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.sales_invoice_lines p join commerce.sales_invoices o on o.id = p.sales_invoice_id where p.id = sales_invoice_line_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."sales_invoice_line_taxes" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.sales_invoice_lines p join commerce.sales_invoices o on o.id = p.sales_invoice_id where p.id = sales_invoice_line_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."sales_invoice_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."sales_invoice_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."sales_invoice_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."sales_invoice_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."sales_invoice_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.sales_invoices o where o.id = sales_invoice_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."sales_invoices" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_org" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING ((true) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."sales_invoices" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_transfer_issue_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_transfer_issue_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.stock_transfer_issues o where o.id = issue_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_transfer_issue_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.stock_transfer_issues o where o.id = issue_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_transfer_issue_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.stock_transfer_issues o where o.id = issue_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_transfer_issue_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.stock_transfer_issues o where o.id = issue_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_transfer_issues" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_org" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING ((true) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."stock_transfer_issues" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_transfer_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_transfer_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.stock_transfers o where o.id = stock_transfer_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_transfer_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.stock_transfers o where o.id = stock_transfer_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_transfer_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.stock_transfers o where o.id = stock_transfer_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_transfer_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.stock_transfers o where o.id = stock_transfer_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_transfer_receipt_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_transfer_receipt_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.stock_transfer_receipts o where o.id = receipt_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_transfer_receipt_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.stock_transfer_receipts o where o.id = receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_transfer_receipt_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.stock_transfer_receipts o where o.id = receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_transfer_receipt_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.stock_transfer_receipts o where o.id = receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_transfer_receipts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_org" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING ((true) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."stock_transfer_receipts" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_org" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING ((true) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_transfers" AS RESTRICTIVE FOR DELETE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));