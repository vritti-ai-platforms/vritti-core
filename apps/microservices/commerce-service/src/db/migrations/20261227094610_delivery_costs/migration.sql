CREATE TYPE "commerce"."delivery_cost_calculation" AS ENUM('FIXED', 'PER_QUANTITY', 'PERCENT');--> statement-breakpoint
ALTER TYPE "commerce"."supplier_billing_line_type" ADD VALUE 'DELIVERY_COST';--> statement-breakpoint
CREATE TABLE "commerce"."purchase_order_delivery_cost_receipts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_order_id" uuid NOT NULL,
	"item_delivery_cost_id" uuid NOT NULL,
	"goods_receipt_item_id" uuid NOT NULL,
	"payee_supplier_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"value" bigint NOT NULL,
	"stock_value" bigint NOT NULL,
	"cleared_quantity" numeric(12,3) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_order_delivery_cost_receipts" UNIQUE("item_delivery_cost_id","goods_receipt_item_id"),
	CONSTRAINT "purchase_order_delivery_cost_receipts_cleared_chk" CHECK ("cleared_quantity" >= 0 and "cleared_quantity" <= "quantity")
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_cost_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_order_delivery_costs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_order_id" uuid NOT NULL,
	"purchase_order_item_id" uuid,
	"supplier_delivery_cost_id" uuid,
	"category" "commerce"."cost_category" NOT NULL,
	"calculation" "commerce"."delivery_cost_calculation" NOT NULL,
	"whole_order" boolean DEFAULT false NOT NULL,
	"distribution" "commerce"."cost_distribution_method",
	"amount" bigint,
	"percent" numeric(7,4),
	"uom_id" uuid,
	"payee_supplier_id" uuid NOT NULL,
	"is_changed" boolean DEFAULT false NOT NULL,
	"value" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_order_delivery_costs_kind" UNIQUE NULLS NOT DISTINCT("purchase_order_id","purchase_order_item_id","category","calculation"),
	CONSTRAINT "purchase_order_delivery_costs_category_chk" CHECK ("category"::text in ('FREIGHT', 'CUSTOMS')),
	CONSTRAINT "purchase_order_delivery_costs_rate_chk" CHECK (case "calculation"::text
        when 'PERCENT' then "percent" > 0 and "amount" is null and "uom_id" is null
        when 'PER_QUANTITY' then "amount" > 0 and "percent" is null and "uom_id" is not null
        else "amount" > 0 and "percent" is null and "uom_id" is null end),
	CONSTRAINT "purchase_order_delivery_costs_whole_order_chk" CHECK (("whole_order" = ("distribution" is not null)) and (not "whole_order" or "calculation"::text = 'FIXED')),
	CONSTRAINT "purchase_order_delivery_costs_line_chk" CHECK ("purchase_order_item_id" is null or not "whole_order"),
	CONSTRAINT "purchase_order_delivery_costs_value_chk" CHECK ("value" >= 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_costs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_order_item_delivery_costs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_order_id" uuid NOT NULL,
	"delivery_cost_id" uuid NOT NULL,
	"purchase_order_item_id" uuid NOT NULL,
	"basis_quantity" numeric(14,3),
	"value" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_order_item_delivery_costs" UNIQUE("delivery_cost_id","purchase_order_item_id"),
	CONSTRAINT "purchase_order_item_delivery_costs_value_chk" CHECK ("value" >= 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_item_delivery_costs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_delivery_cost_scales" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"delivery_cost_id" uuid NOT NULL,
	"from_quantity" numeric(14,3),
	"from_value" bigint,
	"amount" bigint,
	"percent" numeric(7,4),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_delivery_cost_scales_from" UNIQUE NULLS NOT DISTINCT("delivery_cost_id","from_quantity","from_value"),
	CONSTRAINT "supplier_delivery_cost_scales_from_chk" CHECK (num_nonnulls("from_quantity", "from_value") = 1 and coalesce("from_quantity", "from_value") > 0),
	CONSTRAINT "supplier_delivery_cost_scales_rate_chk" CHECK (num_nonnulls("amount", "percent") = 1 and coalesce("amount", "percent") > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_cost_scales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_delivery_costs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"supplier_item_id" uuid,
	"category" "commerce"."cost_category" NOT NULL,
	"calculation" "commerce"."delivery_cost_calculation" NOT NULL,
	"whole_order" boolean DEFAULT false NOT NULL,
	"distribution" "commerce"."cost_distribution_method",
	"amount" bigint,
	"percent" numeric(7,4),
	"uom_id" uuid,
	"currency_code" varchar(3) NOT NULL,
	"payee_supplier_id" uuid,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_delivery_costs_from" UNIQUE NULLS NOT DISTINCT("supplier_id","purchasing_organization_id","supplier_item_id","category","calculation","currency_code","valid_from"),
	CONSTRAINT "supplier_delivery_costs_category_chk" CHECK ("category"::text in ('FREIGHT', 'CUSTOMS')),
	CONSTRAINT "supplier_delivery_costs_rate_chk" CHECK (case "calculation"::text
        when 'PERCENT' then "percent" > 0 and "amount" is null and "uom_id" is null
        when 'PER_QUANTITY' then "amount" > 0 and "percent" is null and "uom_id" is not null
        else "amount" > 0 and "percent" is null and "uom_id" is null end),
	CONSTRAINT "supplier_delivery_costs_whole_order_chk" CHECK (("whole_order" = ("distribution" is not null)) and (not "whole_order" or "calculation"::text = 'FIXED')),
	CONSTRAINT "supplier_delivery_costs_item_chk" CHECK ("supplier_item_id" is null or not "whole_order"),
	CONSTRAINT "supplier_delivery_costs_validity_chk" CHECK ("valid_to" is null or "valid_to" >= "valid_from")
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_costs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD COLUMN "delivery_cost_terms_copied" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD COLUMN "delivery_cost_receipt_id" uuid;--> statement-breakpoint
CREATE INDEX "idx_purchase_order_delivery_cost_receipts_order" ON "commerce"."purchase_order_delivery_cost_receipts" ("purchase_order_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_delivery_cost_receipts_receipt" ON "commerce"."purchase_order_delivery_cost_receipts" ("goods_receipt_item_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_delivery_cost_receipts_payee" ON "commerce"."purchase_order_delivery_cost_receipts" ("payee_supplier_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_delivery_costs_line" ON "commerce"."purchase_order_delivery_costs" ("purchase_order_item_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_delivery_costs_term" ON "commerce"."purchase_order_delivery_costs" ("supplier_delivery_cost_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_delivery_costs_payee" ON "commerce"."purchase_order_delivery_costs" ("payee_supplier_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_item_delivery_costs_order" ON "commerce"."purchase_order_item_delivery_costs" ("purchase_order_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_item_delivery_costs_line" ON "commerce"."purchase_order_item_delivery_costs" ("purchase_order_item_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_delivery_cost_scales_purchasing_org" ON "commerce"."supplier_delivery_cost_scales" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_delivery_costs_purchasing_org" ON "commerce"."supplier_delivery_costs" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_delivery_costs_supplier_item" ON "commerce"."supplier_delivery_costs" ("supplier_item_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_delivery_costs_payee" ON "commerce"."supplier_delivery_costs" ("payee_supplier_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_lines_delivery_cost_receipt" ON "commerce"."supplier_billing_lines" ("delivery_cost_receipt_id");--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_cost_receipts" ADD CONSTRAINT "purchase_order_delivery_cost_receipts_0qjlByDuzitY_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "commerce"."purchase_orders"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_cost_receipts" ADD CONSTRAINT "purchase_order_delivery_cost_receipts_gT1GlvonaeWH_fkey" FOREIGN KEY ("item_delivery_cost_id") REFERENCES "commerce"."purchase_order_item_delivery_costs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_cost_receipts" ADD CONSTRAINT "purchase_order_delivery_cost_receipts_s4zqL7nzllN6_fkey" FOREIGN KEY ("goods_receipt_item_id") REFERENCES "commerce"."goods_receipt_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_cost_receipts" ADD CONSTRAINT "purchase_order_delivery_cost_receipts_FZS1fhshcRNX_fkey" FOREIGN KEY ("payee_supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_costs" ADD CONSTRAINT "purchase_order_delivery_costs_0yWFGYJwvwt1_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "commerce"."purchase_orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_costs" ADD CONSTRAINT "purchase_order_delivery_costs_jSJJpqjJzvyf_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_costs" ADD CONSTRAINT "purchase_order_delivery_costs_db9toveNdTup_fkey" FOREIGN KEY ("supplier_delivery_cost_id") REFERENCES "commerce"."supplier_delivery_costs"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_costs" ADD CONSTRAINT "purchase_order_delivery_costs_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_costs" ADD CONSTRAINT "purchase_order_delivery_costs_RFwRbS5Ju1gm_fkey" FOREIGN KEY ("payee_supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_item_delivery_costs" ADD CONSTRAINT "purchase_order_item_delivery_costs_ulJiXg6PSOSB_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "commerce"."purchase_orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_item_delivery_costs" ADD CONSTRAINT "purchase_order_item_delivery_costs_wDdSsyCahJZI_fkey" FOREIGN KEY ("delivery_cost_id") REFERENCES "commerce"."purchase_order_delivery_costs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_item_delivery_costs" ADD CONSTRAINT "purchase_order_item_delivery_costs_SuX2EogNgRnX_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_cost_scales" ADD CONSTRAINT "supplier_delivery_cost_scales_bNkcoq7c4AkD_fkey" FOREIGN KEY ("delivery_cost_id") REFERENCES "commerce"."supplier_delivery_costs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_costs" ADD CONSTRAINT "supplier_delivery_costs_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_costs" ADD CONSTRAINT "supplier_delivery_costs_supplier_item_id_supplier_items_id_fkey" FOREIGN KEY ("supplier_item_id") REFERENCES "commerce"."supplier_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_costs" ADD CONSTRAINT "supplier_delivery_costs_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_costs" ADD CONSTRAINT "supplier_delivery_costs_payee_supplier_id_suppliers_id_fkey" FOREIGN KEY ("payee_supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_VeOhEVGsA4X6_fkey" FOREIGN KEY ("delivery_cost_receipt_id") REFERENCES "commerce"."purchase_order_delivery_cost_receipts"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_delivery_cost_chk" CHECK (("line_type"::text = 'DELIVERY_COST') = ("delivery_cost_receipt_id" IS NOT NULL) AND ("line_type"::text <> 'DELIVERY_COST' OR ("purchase_order_item_id" IS NULL AND "goods_receipt_item_id" IS NULL AND "goods_receipt_lot_id" IS NULL AND "inventory_item_id" IS NULL AND "uom_id" IS NULL AND "invoiced_primary_qty" > 0)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_order_delivery_cost_receipts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_order_delivery_cost_receipts" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_order_delivery_cost_receipts" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_order_delivery_cost_receipts" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_order_delivery_cost_receipts" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_order_delivery_costs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_order_delivery_costs" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_order_delivery_costs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_order_delivery_costs" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_order_delivery_costs" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_order_item_delivery_costs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_order_item_delivery_costs" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_order_item_delivery_costs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_order_item_delivery_costs" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_order_item_delivery_costs" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_delivery_cost_scales" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_delivery_cost_scales" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_delivery_cost_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."supplier_delivery_cost_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_delivery_cost_scales" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_delivery_cost_scales" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_delivery_cost_scales" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_delivery_cost_scales" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_delivery_costs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_delivery_costs" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_delivery_costs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."supplier_delivery_costs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_delivery_costs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_delivery_costs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_delivery_costs" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_delivery_costs" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));