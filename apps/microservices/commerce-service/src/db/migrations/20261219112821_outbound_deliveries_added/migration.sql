CREATE TYPE "commerce"."delivery_shipment_status" AS ENUM('NOT_SHIPPED', 'PICKUP_PENDING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNING', 'RETURNED', 'LOST', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."outbound_delivery_kind" AS ENUM('SALE', 'TRANSFER', 'INTERCOMPANY');--> statement-breakpoint
CREATE TYPE "commerce"."outbound_delivery_status" AS ENUM('WAITING', 'PACKING', 'PACKED', 'READY_FOR_PICKUP', 'SHIPPED', 'CANCELLED');--> statement-breakpoint
CREATE SEQUENCE "commerce"."outbound_delivery_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "commerce"."delivery_allocations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"outbound_delivery_id" uuid NOT NULL,
	"outbound_delivery_item_id" uuid,
	"inventory_item_id" uuid NOT NULL,
	"quant_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"serial_id" uuid,
	"packed_at" timestamp with time zone,
	"issued_at" timestamp with time zone,
	"verified_at" timestamp with time zone,
	"delivery_package_material_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."delivery_package_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"delivery_package_id" uuid NOT NULL,
	"outbound_delivery_item_id" uuid NOT NULL,
	"delivery_allocation_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_delivery_package_items_package_allocation" UNIQUE("delivery_package_id","delivery_allocation_id"),
	CONSTRAINT "delivery_package_items_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."delivery_package_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."delivery_package_materials" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"delivery_package_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"from_type" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_delivery_package_materials_package_item" UNIQUE("delivery_package_id","inventory_item_id"),
	CONSTRAINT "delivery_package_materials_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."delivery_package_materials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."delivery_packages" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"outbound_delivery_id" uuid NOT NULL,
	"sequence" integer NOT NULL,
	"packaging_type_id" uuid,
	"length" numeric(12,3),
	"width" numeric(12,3),
	"height" numeric(12,3),
	"weight_grams" integer,
	"sealed_at" timestamp with time zone,
	"shipping_location_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_delivery_packages_delivery_sequence" UNIQUE("outbound_delivery_id","sequence"),
	CONSTRAINT "delivery_packages_measures_chk" CHECK (("length" IS NULL OR "length" > 0)
        AND ("width" IS NULL OR "width" > 0)
        AND ("height" IS NULL OR "height" > 0)
        AND ("weight_grams" IS NULL OR "weight_grams" > 0)),
	CONSTRAINT "delivery_packages_sealed_chk" CHECK ("sealed_at" IS NULL OR "weight_grams" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "commerce"."delivery_packages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."outbound_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"delivery_number" varchar(50) NOT NULL,
	"kind" "commerce"."outbound_delivery_kind" NOT NULL,
	"status" "commerce"."outbound_delivery_status" DEFAULT 'WAITING'::"commerce"."outbound_delivery_status" NOT NULL,
	"shipment_status" "commerce"."delivery_shipment_status",
	"on_hold" boolean DEFAULT false NOT NULL,
	"hold_reason" text,
	"party_id" uuid,
	"receiving_site_id" uuid,
	"ship_to_name" varchar(255),
	"ship_to_phone" varchar(20),
	"ship_to_address" jsonb,
	"goods_issued_at" timestamp with time zone,
	"logistics_shipment_id" uuid CONSTRAINT "uq_outbound_deliveries_logistics_shipment" UNIQUE,
	"reversed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"transport_document_name" varchar(100),
	"transport_document_number" varchar(100),
	"transport_document_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_outbound_deliveries_org_number" UNIQUE("organization_id","delivery_number"),
	CONSTRAINT "outbound_deliveries_receiver_chk" CHECK (("kind"::text = 'SALE') = ("receiving_site_id" is null) and ("kind"::text = 'SALE' or "party_id" is not null)),
	CONSTRAINT "outbound_deliveries_ship_to_chk" CHECK ("ship_to_address" is null or "ship_to_address" ?& array['countryCode', 'line1']),
	CONSTRAINT "outbound_deliveries_goods_issue_chk" CHECK (("goods_issued_at" is not null) = ("status"::text = 'SHIPPED') and ("reversed_at" is null or "goods_issued_at" is not null)),
	CONSTRAINT "outbound_deliveries_cancelled_chk" CHECK (("cancelled_at" is not null) = ("status"::text = 'CANCELLED')),
	CONSTRAINT "outbound_deliveries_hold_chk" CHECK (("hold_reason" is null) or "on_hold"),
	CONSTRAINT "outbound_deliveries_transport_document_chk" CHECK (("transport_document_name" is null) = ("transport_document_number" is null) and ("transport_document_number" is null) = ("transport_document_date" is null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."outbound_deliveries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."outbound_delivery_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"outbound_delivery_id" uuid NOT NULL,
	"order_item_id" uuid,
	"purchase_order_item_id" uuid,
	"inventory_item_id" uuid,
	"name" varchar(500) NOT NULL,
	"code" varchar(200),
	"quantity" numeric(12,3) NOT NULL,
	"allocated_quantity" numeric(12,3) DEFAULT '0' NOT NULL,
	"fulfilled_quantity" numeric(12,3) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_outbound_delivery_items_order_item" UNIQUE("outbound_delivery_id","order_item_id"),
	CONSTRAINT "uq_outbound_delivery_items_po_item" UNIQUE("outbound_delivery_id","purchase_order_item_id"),
	CONSTRAINT "outbound_delivery_items_source_chk" CHECK (("order_item_id" is null) <> ("purchase_order_item_id" is null) and ("purchase_order_item_id" is null) = ("inventory_item_id" is null)),
	CONSTRAINT "outbound_delivery_items_quantity_chk" CHECK ("quantity" > 0 and "allocated_quantity" >= 0 and "fulfilled_quantity" >= 0 and "allocated_quantity" <= "quantity" and "fulfilled_quantity" <= "quantity")
);
--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."outbound_delivery_transfer_terms" (
	"outbound_delivery_id" uuid PRIMARY KEY,
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"buyer_legal_entity_id" uuid NOT NULL,
	"seller_registration_id" uuid,
	"buyer_registration_id" uuid,
	"seller_address" jsonb NOT NULL,
	"fiscal_year_start_month" integer NOT NULL,
	"invoice_expected" boolean NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"transfer_markup_percent" numeric(5,2),
	"payment_term_id" uuid,
	CONSTRAINT "outbound_delivery_transfer_terms_fiscal_year_chk" CHECK ("fiscal_year_start_month" between 1 and 12),
	CONSTRAINT "outbound_delivery_transfer_terms_intercompany_chk" CHECK (("transfer_markup_percent" is null) = ("payment_term_id" is null)),
	CONSTRAINT "outbound_delivery_transfer_terms_invoice_chk" CHECK (not "invoice_expected" or ("seller_registration_id" is not null and "buyer_registration_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_transfer_terms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD COLUMN "outbound_delivery_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD COLUMN "outbound_delivery_item_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ADD COLUMN "outbound_delivery_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD COLUMN "delivered_quantity" numeric(12,3) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD COLUMN "cancelled_quantity" numeric(12,3) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "supplying_site_id" uuid;--> statement-breakpoint
CREATE INDEX "idx_delivery_allocations_delivery" ON "commerce"."delivery_allocations" ("outbound_delivery_id");--> statement-breakpoint
CREATE INDEX "idx_delivery_allocations_item" ON "commerce"."delivery_allocations" ("outbound_delivery_item_id");--> statement-breakpoint
CREATE INDEX "idx_delivery_allocations_package_material" ON "commerce"."delivery_allocations" ("delivery_package_material_id");--> statement-breakpoint
CREATE INDEX "idx_delivery_package_items_allocation" ON "commerce"."delivery_package_items" ("delivery_allocation_id");--> statement-breakpoint
CREATE INDEX "idx_delivery_package_items_item" ON "commerce"."delivery_package_items" ("outbound_delivery_item_id");--> statement-breakpoint
CREATE INDEX "idx_delivery_packages_delivery" ON "commerce"."delivery_packages" ("organization_id","outbound_delivery_id");--> statement-breakpoint
CREATE INDEX "idx_outbound_deliveries_site_status" ON "commerce"."outbound_deliveries" ("organization_id","site_id","status");--> statement-breakpoint
CREATE INDEX "idx_outbound_deliveries_receiving_site" ON "commerce"."outbound_deliveries" ("receiving_site_id");--> statement-breakpoint
CREATE INDEX "idx_outbound_deliveries_party" ON "commerce"."outbound_deliveries" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_outbound_delivery_items_order_item" ON "commerce"."outbound_delivery_items" ("order_item_id");--> statement-breakpoint
CREATE INDEX "idx_outbound_delivery_items_po_item" ON "commerce"."outbound_delivery_items" ("purchase_order_item_id");--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_dj19ESUbzqws_fkey" FOREIGN KEY ("outbound_delivery_id") REFERENCES "commerce"."outbound_deliveries"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" ADD CONSTRAINT "customer_billing_lines_NL070VlYEiNb_fkey" FOREIGN KEY ("outbound_delivery_item_id") REFERENCES "commerce"."outbound_delivery_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ADD CONSTRAINT "delivery_allocations_jGZNOZhFhbrE_fkey" FOREIGN KEY ("outbound_delivery_id") REFERENCES "commerce"."outbound_deliveries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ADD CONSTRAINT "delivery_allocations_YGmfPfRmj8Rv_fkey" FOREIGN KEY ("outbound_delivery_item_id") REFERENCES "commerce"."outbound_delivery_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ADD CONSTRAINT "delivery_allocations_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ADD CONSTRAINT "delivery_allocations_quant_id_inventory_item_quants_id_fkey" FOREIGN KEY ("quant_id") REFERENCES "commerce"."inventory_item_quants"("id");--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ADD CONSTRAINT "delivery_allocations_serial_id_inventory_item_serials_id_fkey" FOREIGN KEY ("serial_id") REFERENCES "commerce"."inventory_item_serials"("id");--> statement-breakpoint
ALTER TABLE "commerce"."delivery_allocations" ADD CONSTRAINT "delivery_allocations_YNN0orR70dAp_fkey" FOREIGN KEY ("delivery_package_material_id") REFERENCES "commerce"."delivery_package_materials"("id");--> statement-breakpoint
ALTER TABLE "commerce"."delivery_package_items" ADD CONSTRAINT "delivery_package_items_xbFJkij3NXVz_fkey" FOREIGN KEY ("delivery_package_id") REFERENCES "commerce"."delivery_packages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_package_items" ADD CONSTRAINT "delivery_package_items_cx4eX4NJXuA9_fkey" FOREIGN KEY ("outbound_delivery_item_id") REFERENCES "commerce"."outbound_delivery_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_package_items" ADD CONSTRAINT "delivery_package_items_FkXxUwXLAMk9_fkey" FOREIGN KEY ("delivery_allocation_id") REFERENCES "commerce"."delivery_allocations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_package_materials" ADD CONSTRAINT "delivery_package_materials_HUWKst2n71V3_fkey" FOREIGN KEY ("delivery_package_id") REFERENCES "commerce"."delivery_packages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_package_materials" ADD CONSTRAINT "delivery_package_materials_k7s2WwpKXeqr_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."delivery_packages" ADD CONSTRAINT "delivery_packages_XVKgdfO7VcD6_fkey" FOREIGN KEY ("outbound_delivery_id") REFERENCES "commerce"."outbound_deliveries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_packages" ADD CONSTRAINT "delivery_packages_packaging_type_id_packaging_types_id_fkey" FOREIGN KEY ("packaging_type_id") REFERENCES "commerce"."packaging_types"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."delivery_packages" ADD CONSTRAINT "delivery_packages_shipping_location_id_locations_id_fkey" FOREIGN KEY ("shipping_location_id") REFERENCES "commerce"."locations"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ADD CONSTRAINT "inbound_deliveries_zkFxFos8DRss_fkey" FOREIGN KEY ("outbound_delivery_id") REFERENCES "commerce"."outbound_deliveries"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_deliveries" ADD CONSTRAINT "outbound_deliveries_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_items" ADD CONSTRAINT "outbound_delivery_items_pjzds1eJRA8S_fkey" FOREIGN KEY ("outbound_delivery_id") REFERENCES "commerce"."outbound_deliveries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_items" ADD CONSTRAINT "outbound_delivery_items_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_items" ADD CONSTRAINT "outbound_delivery_items_8WcLay9tvWF5_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_items" ADD CONSTRAINT "outbound_delivery_items_PQszs7JdakB9_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_transfer_terms" ADD CONSTRAINT "outbound_delivery_transfer_terms_Ds9UqxkBGL4f_fkey" FOREIGN KEY ("outbound_delivery_id") REFERENCES "commerce"."outbound_deliveries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_transfer_terms" ADD CONSTRAINT "outbound_delivery_transfer_terms_ov0DLd76pPtN_fkey" FOREIGN KEY ("seller_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_transfer_terms" ADD CONSTRAINT "outbound_delivery_transfer_terms_k9vzhtNjgX6n_fkey" FOREIGN KEY ("buyer_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_transfer_terms" ADD CONSTRAINT "outbound_delivery_transfer_terms_jA9izPKjwnRU_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."delivery_allocations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."delivery_package_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."delivery_package_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."delivery_package_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."delivery_package_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."delivery_package_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."delivery_package_materials" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."delivery_package_materials" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."delivery_package_materials" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."delivery_package_materials" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."delivery_package_materials" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.delivery_packages o where o.id = delivery_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."delivery_packages" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."delivery_packages" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."delivery_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."delivery_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."delivery_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."delivery_packages" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."delivery_packages" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."delivery_packages" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."outbound_deliveries" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "reach_read_org" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING ((true) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and receiving_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."outbound_deliveries" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."outbound_delivery_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."outbound_delivery_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."outbound_delivery_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."outbound_delivery_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."outbound_delivery_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."outbound_delivery_transfer_terms" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."outbound_delivery_transfer_terms" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."outbound_delivery_transfer_terms" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."outbound_delivery_transfer_terms" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."outbound_delivery_transfer_terms" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.outbound_deliveries o where o.id = outbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "reach_read_org" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING ((true) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."purchase_orders" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
ALTER POLICY "reach_read_site" ON "commerce"."purchase_orders" TO "vritti_ws_site" USING ((site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
ALTER POLICY "reach_read_po_sg" ON "commerce"."purchase_orders" TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));--> statement-breakpoint
ALTER POLICY "reach_read_le" ON "commerce"."purchase_orders" TO "vritti_ws_le" USING ((legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or ((cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and supplying_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))));