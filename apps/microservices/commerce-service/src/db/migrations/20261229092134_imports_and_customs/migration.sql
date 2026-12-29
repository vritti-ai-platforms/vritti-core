CREATE TYPE "commerce"."customs_declaration_status" AS ENUM('DRAFT', 'POSTED', 'SUPERSEDED');--> statement-breakpoint
CREATE TYPE "commerce"."customs_duty_payer" AS ENUM('IMPORTER', 'AGENT');--> statement-breakpoint
CREATE TYPE "commerce"."import_charge_kind" AS ENUM('DUTY', 'IMPORT_TAX', 'FEE');--> statement-breakpoint
CREATE TYPE "commerce"."import_consignment_status" AS ENUM('PLANNED', 'IN_TRANSIT', 'AT_CUSTOMS', 'CLEARED');--> statement-breakpoint
CREATE TYPE "commerce"."import_delivery_terms" AS ENUM('EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU');--> statement-breakpoint
CREATE TYPE "commerce"."import_tariff_calculation" AS ENUM('PERCENT', 'PER_QUANTITY', 'PERCENT_PLUS_PER_QUANTITY', 'HIGHER_OF_BOTH', 'LOWER_OF_BOTH');--> statement-breakpoint
ALTER TYPE "commerce"."cost_category" ADD VALUE 'INSURANCE' BEFORE 'CUSTOMS';--> statement-breakpoint
ALTER TYPE "commerce"."cost_source_type" ADD VALUE 'IMPORT_CONSIGNMENT';--> statement-breakpoint
ALTER TYPE "commerce"."supplier_billing_line_type" ADD VALUE 'IMPORT_COST';--> statement-breakpoint
ALTER TYPE "commerce"."supplier_billing_line_type" ADD VALUE 'DUTY_REIMBURSEMENT';--> statement-breakpoint
CREATE SEQUENCE "commerce"."import_consignment_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "commerce"."customs_declaration_charges" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"declaration_line_id" uuid NOT NULL,
	"import_charge_id" uuid,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"kind" "commerce"."import_charge_kind" NOT NULL,
	"sequence" integer NOT NULL,
	"is_recoverable" boolean NOT NULL,
	"base" bigint,
	"calculated_amount" bigint,
	"assessed_amount" bigint,
	"is_amount_changed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_customs_declaration_charges_line_code" UNIQUE("declaration_line_id","code"),
	CONSTRAINT "customs_declaration_charges_amount_chk" CHECK (("calculated_amount" is null or "calculated_amount" >= 0) and ("assessed_amount" is null or "assessed_amount" >= 0))
);
--> statement-breakpoint
ALTER TABLE "commerce"."customs_declaration_charges" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."customs_declaration_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"declaration_id" uuid NOT NULL,
	"consignment_line_id" uuid NOT NULL,
	"commodity_code" varchar(20),
	"origin_country_code" varchar(2),
	"calculated_value" bigint,
	"customs_value" bigint,
	"is_value_changed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_customs_declaration_lines" UNIQUE("declaration_id","consignment_line_id"),
	CONSTRAINT "customs_declaration_lines_value_chk" CHECK (("calculated_value" is null or "calculated_value" >= 0) and ("customs_value" is null or "customs_value" >= 0))
);
--> statement-breakpoint
ALTER TABLE "commerce"."customs_declaration_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."customs_declarations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"consignment_id" uuid NOT NULL,
	"amends_id" uuid,
	"status" "commerce"."customs_declaration_status" DEFAULT 'DRAFT'::"commerce"."customs_declaration_status" NOT NULL,
	"declaration_number" varchar(100) NOT NULL,
	"declaration_date" date NOT NULL,
	"conversion_ratios" jsonb DEFAULT '{}' NOT NULL,
	"paid_by" "commerce"."customs_duty_payer" NOT NULL,
	"agent_supplier_id" uuid,
	"paid_on" date,
	"payment_reference" varchar(100),
	"notes" text,
	"posted_by" uuid,
	"posted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customs_declarations_agent_chk" CHECK (("paid_by" = 'AGENT') = ("agent_supplier_id" is not null)),
	CONSTRAINT "customs_declarations_payment_chk" CHECK ("paid_on" is null or ("paid_by" = 'IMPORTER' and "status" <> 'DRAFT')),
	CONSTRAINT "customs_declarations_posted_chk" CHECK (("status" = 'DRAFT') = ("posted_at" is null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."customs_declarations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_charge_bases" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"charge_id" uuid NOT NULL,
	"base_charge_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_import_charge_bases_charge_base" UNIQUE("charge_id","base_charge_id"),
	CONSTRAINT "import_charge_bases_other_charge_chk" CHECK ("charge_id" <> "base_charge_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_charge_bases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_charges" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"kind" "commerce"."import_charge_kind" NOT NULL,
	"sequence" integer NOT NULL,
	"on_customs_value" boolean NOT NULL,
	"applies_to_all_goods" boolean NOT NULL,
	"is_recoverable" boolean NOT NULL,
	"minimum_amount" bigint,
	"maximum_amount" bigint,
	"limit_currency_code" varchar(3),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_import_charges_org_country_code" UNIQUE("organization_id","country_code","code"),
	CONSTRAINT "uq_import_charges_org_country_sequence" UNIQUE("organization_id","country_code","sequence"),
	CONSTRAINT "import_charges_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "import_charges_limits_chk" CHECK (("minimum_amount" is null or "minimum_amount" > 0)
        and ("maximum_amount" is null or "maximum_amount" > 0)
        and ("minimum_amount" is null or "maximum_amount" is null or "minimum_amount" <= "maximum_amount")
        and (("limit_currency_code" is null) = ("minimum_amount" is null and "maximum_amount" is null)))
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_charges" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_consignment_costs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"consignment_id" uuid NOT NULL,
	"category" "commerce"."cost_category" NOT NULL,
	"payee_supplier_id" uuid NOT NULL,
	"description" varchar(200),
	"amount" bigint NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"exchange_ratio" jsonb NOT NULL,
	"distribution" "commerce"."cost_distribution_method" NOT NULL,
	"in_customs_value" boolean NOT NULL,
	"invoiced_value" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_consignment_costs_category_chk" CHECK ("category"::text in ('FREIGHT', 'INSURANCE', 'CUSTOMS')),
	CONSTRAINT "import_consignment_costs_amount_chk" CHECK ("amount" > 0),
	CONSTRAINT "import_consignment_costs_customs_value_chk" CHECK (not "in_customs_value" or "category"::text <> 'CUSTOMS'),
	CONSTRAINT "import_consignment_costs_exchange_ratio_chk" CHECK (("exchange_ratio"->>'fromUnits')::int > 0 and ("exchange_ratio"->>'toUnits')::int > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_consignment_costs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_consignment_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"consignment_id" uuid NOT NULL,
	"inbound_delivery_line_id" uuid NOT NULL CONSTRAINT "uq_import_consignment_lines_delivery_line" UNIQUE,
	"commodity_code" varchar(20),
	"origin_country_code" varchar(2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_consignment_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_consignments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"consignment_number" varchar(50) NOT NULL,
	"status" "commerce"."import_consignment_status" DEFAULT 'PLANNED'::"commerce"."import_consignment_status" NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"delivery_terms" "commerce"."import_delivery_terms" NOT NULL,
	"delivery_terms_place" varchar(100),
	"transport_document_number" varchar(100),
	"expected_arrival_date" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_import_consignments_org_number" UNIQUE("organization_id","consignment_number"),
	CONSTRAINT "import_consignments_country_chk" CHECK ("country_code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_consignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_landed_costs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"consignment_line_id" uuid NOT NULL,
	"goods_receipt_item_id" uuid NOT NULL,
	"consignment_cost_id" uuid,
	"category" "commerce"."cost_category" NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"stock_value" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_import_landed_costs_receipt_cost" UNIQUE NULLS NOT DISTINCT("goods_receipt_item_id","consignment_cost_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_landed_costs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_tariffs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"charge_id" uuid NOT NULL,
	"commodity_code" varchar(20),
	"origin_country_code" varchar(2),
	"calculation" "commerce"."import_tariff_calculation" NOT NULL,
	"percent" numeric(7,4),
	"amount" bigint,
	"currency_code" varchar(3),
	"uom_id" uuid,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_import_tariffs_from" UNIQUE NULLS NOT DISTINCT("charge_id","commodity_code","origin_country_code","valid_from"),
	CONSTRAINT "import_tariffs_commodity_code_chk" CHECK ("commodity_code" ~ '^[0-9]+$'),
	CONSTRAINT "import_tariffs_rate_chk" CHECK (case
        when "calculation" = 'PERCENT' then "percent" is not null and "percent" >= 0 and "amount" is null
        when "calculation" = 'PER_QUANTITY' then "percent" is null and "amount" is not null and "amount" > 0
        else "percent" is not null and "percent" > 0 and "amount" is not null and "amount" > 0 end),
	CONSTRAINT "import_tariffs_amount_chk" CHECK (("amount" is null) = ("currency_code" is null) and ("amount" is null) = ("uom_id" is null)),
	CONSTRAINT "import_tariffs_validity_chk" CHECK ("valid_to" is null or "valid_to" >= "valid_from")
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_tariffs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."import_value_rules" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"includes_freight" boolean NOT NULL,
	"includes_insurance" boolean NOT NULL,
	"assumed_freight_percent" numeric(7,4),
	"assumed_insurance_percent" numeric(7,4),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_import_value_rules_org_country" UNIQUE("organization_id","country_code"),
	CONSTRAINT "import_value_rules_assumed_chk" CHECK (("assumed_freight_percent" is null or ("includes_freight" and "assumed_freight_percent" > 0))
        and ("assumed_insurance_percent" is null or ("includes_insurance" and "assumed_insurance_percent" > 0)))
);
--> statement-breakpoint
ALTER TABLE "commerce"."import_value_rules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD COLUMN "import_consignment_cost_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD COLUMN "customs_declaration_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_items" ADD COLUMN "origin_country_code" varchar(2);--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" ADD COLUMN "is_insurer" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_customs_declaration_charges_import_charge" ON "commerce"."customs_declaration_charges" ("import_charge_id");--> statement-breakpoint
CREATE INDEX "idx_customs_declaration_lines_consignment_line" ON "commerce"."customs_declaration_lines" ("consignment_line_id");--> statement-breakpoint
CREATE INDEX "idx_customs_declarations_consignment" ON "commerce"."customs_declarations" ("consignment_id");--> statement-breakpoint
CREATE INDEX "idx_customs_declarations_amends" ON "commerce"."customs_declarations" ("amends_id");--> statement-breakpoint
CREATE INDEX "idx_customs_declarations_agent" ON "commerce"."customs_declarations" ("agent_supplier_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_customs_declarations_draft" ON "commerce"."customs_declarations" ("consignment_id") WHERE "status" = 'DRAFT';--> statement-breakpoint
CREATE UNIQUE INDEX "uq_customs_declarations_posted" ON "commerce"."customs_declarations" ("consignment_id") WHERE "status" = 'POSTED';--> statement-breakpoint
CREATE INDEX "idx_import_charge_bases_base" ON "commerce"."import_charge_bases" ("base_charge_id");--> statement-breakpoint
CREATE INDEX "idx_import_consignment_costs_consignment" ON "commerce"."import_consignment_costs" ("consignment_id");--> statement-breakpoint
CREATE INDEX "idx_import_consignment_costs_payee" ON "commerce"."import_consignment_costs" ("payee_supplier_id");--> statement-breakpoint
CREATE INDEX "idx_import_consignment_lines_consignment" ON "commerce"."import_consignment_lines" ("consignment_id");--> statement-breakpoint
CREATE INDEX "idx_import_consignments_site" ON "commerce"."import_consignments" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_import_landed_costs_line" ON "commerce"."import_landed_costs" ("consignment_line_id");--> statement-breakpoint
CREATE INDEX "idx_import_landed_costs_cost" ON "commerce"."import_landed_costs" ("consignment_cost_id");--> statement-breakpoint
CREATE INDEX "idx_import_tariffs_uom" ON "commerce"."import_tariffs" ("uom_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_lines_import_cost" ON "commerce"."supplier_billing_lines" ("import_consignment_cost_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_lines_customs_declaration" ON "commerce"."supplier_billing_lines" ("customs_declaration_id");--> statement-breakpoint
ALTER TABLE "commerce"."customs_declaration_charges" ADD CONSTRAINT "customs_declaration_charges_DZNhqKVFtLFv_fkey" FOREIGN KEY ("declaration_line_id") REFERENCES "commerce"."customs_declaration_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."customs_declaration_charges" ADD CONSTRAINT "customs_declaration_charges_X1AiZqVg31Ls_fkey" FOREIGN KEY ("import_charge_id") REFERENCES "commerce"."import_charges"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."customs_declaration_lines" ADD CONSTRAINT "customs_declaration_lines_QkfQljRHWuuN_fkey" FOREIGN KEY ("declaration_id") REFERENCES "commerce"."customs_declarations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."customs_declaration_lines" ADD CONSTRAINT "customs_declaration_lines_6kXZKhDJnGaa_fkey" FOREIGN KEY ("consignment_line_id") REFERENCES "commerce"."import_consignment_lines"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customs_declarations" ADD CONSTRAINT "customs_declarations_consignment_id_import_consignments_id_fkey" FOREIGN KEY ("consignment_id") REFERENCES "commerce"."import_consignments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."customs_declarations" ADD CONSTRAINT "customs_declarations_amends_id_customs_declarations_id_fkey" FOREIGN KEY ("amends_id") REFERENCES "commerce"."customs_declarations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customs_declarations" ADD CONSTRAINT "customs_declarations_agent_supplier_id_suppliers_id_fkey" FOREIGN KEY ("agent_supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."import_charge_bases" ADD CONSTRAINT "import_charge_bases_charge_id_import_charges_id_fkey" FOREIGN KEY ("charge_id") REFERENCES "commerce"."import_charges"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."import_charge_bases" ADD CONSTRAINT "import_charge_bases_base_charge_id_import_charges_id_fkey" FOREIGN KEY ("base_charge_id") REFERENCES "commerce"."import_charges"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."import_consignment_costs" ADD CONSTRAINT "import_consignment_costs_pQqyaRHx7IN7_fkey" FOREIGN KEY ("consignment_id") REFERENCES "commerce"."import_consignments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."import_consignment_costs" ADD CONSTRAINT "import_consignment_costs_payee_supplier_id_suppliers_id_fkey" FOREIGN KEY ("payee_supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."import_consignment_lines" ADD CONSTRAINT "import_consignment_lines_nXbgEbPb6CKw_fkey" FOREIGN KEY ("consignment_id") REFERENCES "commerce"."import_consignments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."import_consignment_lines" ADD CONSTRAINT "import_consignment_lines_y1lhvFqBY0PE_fkey" FOREIGN KEY ("inbound_delivery_line_id") REFERENCES "commerce"."inbound_delivery_lines"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."import_landed_costs" ADD CONSTRAINT "import_landed_costs_mEqDtWKnmMxI_fkey" FOREIGN KEY ("consignment_line_id") REFERENCES "commerce"."import_consignment_lines"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."import_landed_costs" ADD CONSTRAINT "import_landed_costs_oFLPjyAzoyjs_fkey" FOREIGN KEY ("goods_receipt_item_id") REFERENCES "commerce"."goods_receipt_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."import_landed_costs" ADD CONSTRAINT "import_landed_costs_sGtFA9OBFQys_fkey" FOREIGN KEY ("consignment_cost_id") REFERENCES "commerce"."import_consignment_costs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."import_tariffs" ADD CONSTRAINT "import_tariffs_charge_id_import_charges_id_fkey" FOREIGN KEY ("charge_id") REFERENCES "commerce"."import_charges"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."import_tariffs" ADD CONSTRAINT "import_tariffs_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_qUK5ZvHlZLhJ_fkey" FOREIGN KEY ("import_consignment_cost_id") REFERENCES "commerce"."import_consignment_costs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_QcypUy0v9UTZ_fkey" FOREIGN KEY ("customs_declaration_id") REFERENCES "commerce"."customs_declarations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_import_chk" CHECK (("line_type"::text = 'IMPORT_COST') = ("import_consignment_cost_id" IS NOT NULL) AND ("line_type"::text = 'DUTY_REIMBURSEMENT') = ("customs_declaration_id" IS NOT NULL) AND ("line_type"::text NOT IN ('IMPORT_COST', 'DUTY_REIMBURSEMENT') OR ("purchase_order_item_id" IS NULL AND "goods_receipt_item_id" IS NULL AND "goods_receipt_lot_id" IS NULL AND "inventory_item_id" IS NULL AND "uom_id" IS NULL)));--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP CONSTRAINT "suppliers_site_bills_no_delivery_chk", ADD CONSTRAINT "suppliers_site_bills_no_delivery_chk" CHECK ("supplying_site_id" is null or not ("is_carrier" or "is_customs_agent" or "is_insurer"));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customs_declaration_charges" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customs_declaration_charges" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.customs_declaration_lines p where p.id = declaration_line_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customs_declaration_charges" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.customs_declaration_lines p join commerce.customs_declarations p2 on p2.id = p.declaration_id join commerce.import_consignments o on o.id = p2.consignment_id where p.id = declaration_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customs_declaration_charges" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.customs_declaration_lines p join commerce.customs_declarations p2 on p2.id = p.declaration_id join commerce.import_consignments o on o.id = p2.consignment_id where p.id = declaration_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."customs_declaration_charges" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.customs_declaration_lines p join commerce.customs_declarations p2 on p2.id = p.declaration_id join commerce.import_consignments o on o.id = p2.consignment_id where p.id = declaration_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customs_declaration_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customs_declaration_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.customs_declarations p where p.id = declaration_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customs_declaration_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.customs_declarations p join commerce.import_consignments o on o.id = p.consignment_id where p.id = declaration_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customs_declaration_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.customs_declarations p join commerce.import_consignments o on o.id = p.consignment_id where p.id = declaration_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."customs_declaration_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.customs_declarations p join commerce.import_consignments o on o.id = p.consignment_id where p.id = declaration_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customs_declarations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customs_declarations" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customs_declarations" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customs_declarations" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."customs_declarations" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_charge_bases" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_charges" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_consignment_costs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."import_consignment_costs" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."import_consignment_costs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."import_consignment_costs" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."import_consignment_costs" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_consignment_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."import_consignment_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."import_consignment_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."import_consignment_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."import_consignment_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.import_consignments o where o.id = consignment_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_consignments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."import_consignments" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."import_consignments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."import_consignments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."import_consignments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."import_consignments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."import_consignments" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."import_consignments" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."import_consignments" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_landed_costs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."import_landed_costs" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.import_consignment_lines p where p.id = consignment_line_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."import_landed_costs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.import_consignment_lines p join commerce.import_consignments o on o.id = p.consignment_id where p.id = consignment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."import_landed_costs" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.import_consignment_lines p join commerce.import_consignments o on o.id = p.consignment_id where p.id = consignment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."import_landed_costs" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.import_consignment_lines p join commerce.import_consignments o on o.id = p.consignment_id where p.id = consignment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_tariffs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."import_value_rules" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));