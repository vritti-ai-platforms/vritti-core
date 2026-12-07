CREATE TABLE "commerce"."order_package_inventory_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_package_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"from_type" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_package_inventory_items_package_item" UNIQUE("order_package_id","inventory_item_id"),
	CONSTRAINT "order_package_inventory_items_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_package_inventory_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."order_package_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_package_id" uuid NOT NULL,
	"order_item_id" uuid NOT NULL,
	"allocation_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_package_items_package_allocation" UNIQUE("order_package_id","allocation_id"),
	CONSTRAINT "order_package_items_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."order_packages" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"order_id" uuid NOT NULL,
	"sequence" integer NOT NULL,
	"packaging_type_id" uuid,
	"length" numeric(12,3),
	"width" numeric(12,3),
	"height" numeric(12,3),
	"weight_grams" integer,
	"sealed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_packages_order_sequence" UNIQUE("order_id","sequence"),
	CONSTRAINT "order_packages_measures_chk" CHECK (("length" IS NULL OR "length" > 0)
        AND ("width" IS NULL OR "width" > 0)
        AND ("height" IS NULL OR "height" > 0)
        AND ("weight_grams" IS NULL OR "weight_grams" > 0)),
	CONSTRAINT "order_packages_sealed_chk" CHECK ("sealed_at" IS NULL OR "weight_grams" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD COLUMN "order_package_inventory_item_id" uuid;--> statement-breakpoint
CREATE INDEX "idx_order_package_items_allocation" ON "commerce"."order_package_items" ("allocation_id");--> statement-breakpoint
CREATE INDEX "idx_order_packages_order" ON "commerce"."order_packages" ("organization_id","order_id");--> statement-breakpoint
CREATE INDEX "idx_order_item_quant_allocations_package_material" ON "commerce"."order_item_quant_allocations" ("order_package_inventory_item_id");--> statement-breakpoint
ALTER TABLE "commerce"."order_package_inventory_items" ADD CONSTRAINT "order_package_inventory_items_CjkSfdoZgevU_fkey" FOREIGN KEY ("order_package_id") REFERENCES "commerce"."order_packages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_package_inventory_items" ADD CONSTRAINT "order_package_inventory_items_WkmoV7BF6yPi_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ADD CONSTRAINT "order_package_items_order_package_id_order_packages_id_fkey" FOREIGN KEY ("order_package_id") REFERENCES "commerce"."order_packages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ADD CONSTRAINT "order_package_items_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ADD CONSTRAINT "order_package_items_Bbmeahji3T9i_fkey" FOREIGN KEY ("allocation_id") REFERENCES "commerce"."order_item_quant_allocations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ADD CONSTRAINT "order_packages_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ADD CONSTRAINT "order_packages_packaging_type_id_packaging_types_id_fkey" FOREIGN KEY ("packaging_type_id") REFERENCES "commerce"."packaging_types"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_wZ99YKHevTZT_fkey" FOREIGN KEY ("order_package_inventory_item_id") REFERENCES "commerce"."order_package_inventory_items"("id");--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_package_inventory_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_package_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."order_package_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."order_package_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."order_package_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."order_package_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_packages" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."order_packages" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."order_packages" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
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
CREATE POLICY "owner_delete" ON "commerce"."order_packages" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));