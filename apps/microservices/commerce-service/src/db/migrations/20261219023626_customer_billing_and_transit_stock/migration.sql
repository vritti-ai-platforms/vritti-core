CREATE TYPE "commerce"."customer_billing_document_type" AS ENUM('INVOICE', 'CREDIT_NOTE');--> statement-breakpoint
CREATE TYPE "commerce"."customer_billing_line_type" AS ENUM('ITEM', 'CHARGE');--> statement-breakpoint
CREATE TYPE "commerce"."customer_billing_payment_status" AS ENUM('UNPAID', 'PARTIAL', 'PAID');--> statement-breakpoint
CREATE TABLE "commerce"."inbound_delivery_line_quants" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inbound_delivery_line_id" uuid NOT NULL,
	"transit_quant_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbound_delivery_line_quants_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."inbound_delivery_line_quants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."b2b_order_terms" (
	"order_id" uuid PRIMARY KEY,
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"buyer_site_id" uuid NOT NULL,
	"buyer_legal_entity_id" uuid NOT NULL,
	"seller_registration_id" uuid,
	"buyer_registration_id" uuid,
	"seller_address" jsonb NOT NULL,
	"fiscal_year_start_month" integer NOT NULL,
	"invoice_expected" boolean NOT NULL,
	"transfer_markup_percent" numeric(5,2),
	"payment_term_id" uuid,
	CONSTRAINT "b2b_order_terms_fiscal_year_chk" CHECK ("fiscal_year_start_month" between 1 and 12),
	CONSTRAINT "b2b_order_terms_intercompany_chk" CHECK (("transfer_markup_percent" is null) = ("payment_term_id" is null)),
	CONSTRAINT "b2b_order_terms_invoice_chk" CHECK (not "invoice_expected" or ("seller_registration_id" is not null and "buyer_registration_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."b2b_order_terms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."customer_billing" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"document_type" "commerce"."customer_billing_document_type" DEFAULT 'INVOICE'::"commerce"."customer_billing_document_type" NOT NULL,
	"party_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"order_delivery_id" uuid NOT NULL,
	"corrects_invoice_id" uuid,
	"invoice_number" varchar(16) NOT NULL,
	"invoice_date" date NOT NULL,
	"seller_registration_id" uuid,
	"buyer_registration_id" uuid,
	"buyer_site_id" uuid,
	"buyer_legal_entity_id" uuid,
	"place_of_supply_jurisdiction_id" uuid,
	"seller_registration_number" varchar(50),
	"seller_legal_name" varchar(255) NOT NULL,
	"seller_address" jsonb,
	"buyer_registration_number" varchar(50),
	"buyer_legal_name" varchar(255) NOT NULL,
	"buyer_address" jsonb,
	"currency_code" varchar(3) NOT NULL,
	"subtotal" bigint NOT NULL,
	"tax_amount" bigint NOT NULL,
	"total_amount" bigint NOT NULL,
	"payment_term_id" uuid,
	"due_date" date,
	"payment_status" "commerce"."customer_billing_payment_status",
	"e_invoice_required" boolean DEFAULT false NOT NULL,
	"e_invoice_reference" varchar(64),
	"e_invoice_ack_number" varchar(30),
	"e_invoice_ack_date" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_customer_billing_seller_registration_number" UNIQUE("seller_registration_id","invoice_number"),
	CONSTRAINT "uq_customer_billing_delivery" UNIQUE NULLS NOT DISTINCT("document_type","order_delivery_id","corrects_invoice_id"),
	CONSTRAINT "customer_billing_corrects_chk" CHECK (("corrects_invoice_id" is not null) = ("document_type" = 'CREDIT_NOTE')),
	CONSTRAINT "customer_billing_payment_status_chk" CHECK (("payment_status" is not null) = ("payment_term_id" is not null)),
	CONSTRAINT "customer_billing_e_invoice_chk" CHECK (("e_invoice_reference" is null) = ("e_invoice_ack_number" is null) and ("e_invoice_reference" is null) = ("e_invoice_ack_date" is null)),
	CONSTRAINT "customer_billing_total_chk" CHECK ("total_amount" = "subtotal" + "tax_amount"),
	CONSTRAINT "customer_billing_payment_term_chk" CHECK (("payment_term_id" is null) = ("due_date" is null) and ("payment_term_id" is null or "buyer_legal_entity_id" <> "legal_entity_id")),
	CONSTRAINT "customer_billing_seller_registration_chk" CHECK (("seller_registration_id" is null) = ("seller_registration_number" is null)),
	CONSTRAINT "customer_billing_buyer_registration_chk" CHECK (("buyer_registration_id" is null) = ("buyer_registration_number" is null)),
	CONSTRAINT "customer_billing_buyer_site_chk" CHECK (("buyer_site_id" is null) = ("buyer_legal_entity_id" is null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."customer_billing_line_taxes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"customer_billing_line_id" uuid NOT NULL,
	"tax_component_id" uuid NOT NULL,
	"component_code" varchar(50) NOT NULL,
	"component_name" varchar(255) NOT NULL,
	"rate" numeric(7,4) NOT NULL,
	"taxable_value" bigint NOT NULL,
	"tax_amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_customer_billing_line_taxes_line_component" UNIQUE("customer_billing_line_id","tax_component_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_line_taxes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."customer_billing_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"customer_billing_id" uuid NOT NULL,
	"line_number" integer NOT NULL,
	"corrects_line_id" uuid,
	"line_type" "commerce"."customer_billing_line_type" DEFAULT 'ITEM'::"commerce"."customer_billing_line_type" NOT NULL,
	"order_item_id" uuid,
	"inventory_item_id" uuid,
	"item_name" varchar(500) NOT NULL,
	"item_sku" varchar(200),
	"commodity_code" varchar(20),
	"uom_id" uuid,
	"uom_symbol" varchar(10),
	"unit_qty" numeric(12,3) NOT NULL,
	"stock_qty" numeric(12,3),
	"unit_price" bigint NOT NULL,
	"taxable_value" bigint NOT NULL,
	"tax_amount" bigint NOT NULL,
	"line_total" bigint NOT NULL,
	"tax_class_id" uuid,
	"tax_group_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_customer_billing_lines_invoice_line" UNIQUE("customer_billing_id","line_number"),
	CONSTRAINT "customer_billing_lines_item_chk" CHECK (("line_type"::text = 'ITEM') = ("order_item_id" is not null) and ("line_type"::text = 'ITEM' or "inventory_item_id" is null)),
	CONSTRAINT "customer_billing_lines_stock_item_chk" CHECK (("inventory_item_id" is null) = ("uom_id" is null) and ("inventory_item_id" is null) = ("uom_symbol" is null) and ("inventory_item_id" is null) = ("stock_qty" is null) and ("inventory_item_id" is null) = ("tax_class_id" is null) and ("inventory_item_id" is null) = ("tax_group_id" is null)),
	CONSTRAINT "customer_billing_lines_qty_chk" CHECK ("unit_qty" > 0 and ("stock_qty" is null or "stock_qty" > 0)),
	CONSTRAINT "customer_billing_lines_total_chk" CHECK ("line_total" = "taxable_value" + "tax_amount")
);
--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."customer_billing_payments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"customer_billing_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"payment_date" date NOT NULL,
	"method" "commerce"."settlement_method" NOT NULL,
	"reference" varchar(100),
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_billing_payments_amount_chk" CHECK ("amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD COLUMN "customer_billing_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" ADD COLUMN "customer_billing_payment_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "uq_supplier_billing_customer_billing" UNIQUE("customer_billing_id","document_type");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" ADD CONSTRAINT "uq_supplier_billing_payments_customer_billing_payment" UNIQUE("customer_billing_payment_id");--> statement-breakpoint
CREATE INDEX "idx_inbound_delivery_line_quants_line" ON "commerce"."inbound_delivery_line_quants" ("inbound_delivery_line_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_customer_billing_site_number" ON "commerce"."customer_billing" ("site_id","invoice_number") WHERE "seller_registration_id" is null;--> statement-breakpoint
CREATE INDEX "idx_customer_billing_order" ON "commerce"."customer_billing" ("order_id");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_party" ON "commerce"."customer_billing" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_site_date" ON "commerce"."customer_billing" ("site_id","invoice_date");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_buyer_site_date" ON "commerce"."customer_billing" ("buyer_site_id","invoice_date");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_buyer_le_date" ON "commerce"."customer_billing" ("buyer_legal_entity_id","invoice_date");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_corrects" ON "commerce"."customer_billing" ("corrects_invoice_id");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_line_taxes_component" ON "commerce"."customer_billing_line_taxes" ("tax_component_id");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_lines_order_item" ON "commerce"."customer_billing_lines" ("order_item_id");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_lines_item" ON "commerce"."customer_billing_lines" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_lines_corrects" ON "commerce"."customer_billing_lines" ("corrects_line_id");--> statement-breakpoint
CREATE INDEX "idx_customer_billing_payments_invoice" ON "commerce"."customer_billing_payments" ("customer_billing_id");--> statement-breakpoint
ALTER TABLE "commerce"."inbound_delivery_line_quants" ADD CONSTRAINT "inbound_delivery_line_quants_5tXmzhDTgBVD_fkey" FOREIGN KEY ("inbound_delivery_line_id") REFERENCES "commerce"."inbound_delivery_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inbound_delivery_line_quants" ADD CONSTRAINT "inbound_delivery_line_quants_RIQgklboHW84_fkey" FOREIGN KEY ("transit_quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."b2b_order_terms" ADD CONSTRAINT "b2b_order_terms_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."b2b_order_terms" ADD CONSTRAINT "b2b_order_terms_B1UO0Bw8gQN3_fkey" FOREIGN KEY ("seller_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."b2b_order_terms" ADD CONSTRAINT "b2b_order_terms_XmjPUB1NSziB_fkey" FOREIGN KEY ("buyer_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."b2b_order_terms" ADD CONSTRAINT "b2b_order_terms_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_order_delivery_id_order_deliveries_id_fkey" FOREIGN KEY ("order_delivery_id") REFERENCES "commerce"."order_deliveries"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_corrects_invoice_id_customer_billing_id_fkey" FOREIGN KEY ("corrects_invoice_id") REFERENCES "commerce"."customer_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_oV5vEkJMLOni_fkey" FOREIGN KEY ("seller_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_umu8vUOm0Rlm_fkey" FOREIGN KEY ("buyer_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_gzA9XDBFfed9_fkey" FOREIGN KEY ("place_of_supply_jurisdiction_id") REFERENCES "commerce"."tax_jurisdictions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_line_taxes" ADD CONSTRAINT "customer_billing_line_taxes_I2ZNUklj1ybI_fkey" FOREIGN KEY ("customer_billing_line_id") REFERENCES "commerce"."customer_billing_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_line_taxes" ADD CONSTRAINT "customer_billing_line_taxes_xr4q5rLhtabo_fkey" FOREIGN KEY ("tax_component_id") REFERENCES "commerce"."tax_components"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_rPe9CwlN5S1K_fkey" FOREIGN KEY ("customer_billing_id") REFERENCES "commerce"."customer_billing"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_gGl74EpQqNcg_fkey" FOREIGN KEY ("corrects_line_id") REFERENCES "commerce"."customer_billing_lines"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_g59rajHwPPH1_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("tax_class_id") REFERENCES "commerce"."tax_classes"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_tax_group_id_tax_groups_id_fkey" FOREIGN KEY ("tax_group_id") REFERENCES "commerce"."tax_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_payments" ADD CONSTRAINT "customer_billing_payments_HcMte4aS5VrE_fkey" FOREIGN KEY ("customer_billing_id") REFERENCES "commerce"."customer_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_customer_billing_id_customer_billing_id_fkey" FOREIGN KEY ("customer_billing_id") REFERENCES "commerce"."customer_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_payments" ADD CONSTRAINT "supplier_billing_payments_KZIIhLWojyMB_fkey" FOREIGN KEY ("customer_billing_payment_id") REFERENCES "commerce"."customer_billing_payments"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inbound_delivery_line_quants" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inbound_delivery_line_quants" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.inbound_delivery_lines p where p.id = inbound_delivery_line_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inbound_delivery_line_quants" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.inbound_delivery_lines p join commerce.inbound_deliveries o on o.id = p.inbound_delivery_id where p.id = inbound_delivery_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inbound_delivery_line_quants" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.inbound_delivery_lines p join commerce.inbound_deliveries o on o.id = p.inbound_delivery_id where p.id = inbound_delivery_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inbound_delivery_line_quants" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.inbound_delivery_lines p join commerce.inbound_deliveries o on o.id = p.inbound_delivery_id where p.id = inbound_delivery_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."b2b_order_terms" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."b2b_order_terms" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.orders o where o.id = order_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."b2b_order_terms" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.orders o where o.id = order_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."b2b_order_terms" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.orders o where o.id = order_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."b2b_order_terms" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.orders o where o.id = order_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customer_billing" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customer_billing" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or (cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null and buyer_legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."customer_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."customer_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."customer_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)))) or ((cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null and buyer_legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_org" ON "commerce"."customer_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING ((true) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and buyer_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customer_billing" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customer_billing" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."customer_billing" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customer_billing_line_taxes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customer_billing_line_taxes" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.customer_billing_lines p where p.id = customer_billing_line_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customer_billing_line_taxes" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.customer_billing_lines p join commerce.customer_billing o on o.id = p.customer_billing_id where p.id = customer_billing_line_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customer_billing_line_taxes" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.customer_billing_lines p join commerce.customer_billing o on o.id = p.customer_billing_id where p.id = customer_billing_line_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."customer_billing_line_taxes" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.customer_billing_lines p join commerce.customer_billing o on o.id = p.customer_billing_id where p.id = customer_billing_line_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customer_billing_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customer_billing_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customer_billing_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customer_billing_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."customer_billing_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customer_billing_payments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customer_billing_payments" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customer_billing_payments" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customer_billing_payments" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."customer_billing_payments" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.customer_billing o where o.id = customer_billing_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));