ALTER TABLE "commerce"."uom_dimensions" RENAME TO "uom_measures";--> statement-breakpoint
ALTER TABLE "commerce"."properties" RENAME COLUMN "uom_dimension_id" TO "measure_id";--> statement-breakpoint
ALTER TABLE "commerce"."uom" RENAME COLUMN "dimension_id" TO "measure_id";--> statement-breakpoint
ALTER TABLE "commerce"."properties" DROP CONSTRAINT "properties_unit_group_chk";--> statement-breakpoint
DROP INDEX "commerce"."idx_properties_uom_dimension";--> statement-breakpoint
DROP INDEX "commerce"."idx_uom_dimension";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD COLUMN "weight_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD COLUMN "volume_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD COLUMN "size_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD COLUMN "weight_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD COLUMN "net_weight_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD COLUMN "volume_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD COLUMN "size_uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD COLUMN "order_multiple" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD COLUMN "is_standard" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD COLUMN "un_code" varchar(3);--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD COLUMN "base_offset" numeric(9,3);--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD COLUMN "decimals" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" ADD COLUMN "standard_code" varchar(40);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ALTER COLUMN "weight" SET DATA TYPE numeric(18,6) USING "weight"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ALTER COLUMN "volume" SET DATA TYPE numeric(18,6) USING "volume"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ALTER COLUMN "length" SET DATA TYPE numeric(18,6) USING "length"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ALTER COLUMN "width" SET DATA TYPE numeric(18,6) USING "width"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ALTER COLUMN "height" SET DATA TYPE numeric(18,6) USING "height"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ALTER COLUMN "weight" SET DATA TYPE numeric(18,6) USING "weight"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ALTER COLUMN "net_weight" SET DATA TYPE numeric(18,6) USING "net_weight"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ALTER COLUMN "volume" SET DATA TYPE numeric(18,6) USING "volume"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ALTER COLUMN "length" SET DATA TYPE numeric(18,6) USING "length"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ALTER COLUMN "width" SET DATA TYPE numeric(18,6) USING "width"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ALTER COLUMN "height" SET DATA TYPE numeric(18,6) USING "height"::numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."uom" ALTER COLUMN "measure_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."uom" ALTER COLUMN "base_uom_qty" SET DATA TYPE bigint USING "base_uom_qty"::bigint;--> statement-breakpoint
ALTER TABLE "commerce"."uom" ALTER COLUMN "uom_qty" SET DATA TYPE bigint USING "uom_qty"::bigint;--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" ADD CONSTRAINT "uq_uom_measures_org_standard" UNIQUE("organization_id","standard_code");--> statement-breakpoint
CREATE INDEX "idx_properties_measure" ON "commerce"."properties" ("measure_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_uom_org_standard" ON "commerce"."uom" ("organization_id","un_code") WHERE "is_standard";--> statement-breakpoint
CREATE INDEX "idx_uom_measure" ON "commerce"."uom" ("measure_id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD CONSTRAINT "inventory_item_uom_conversions_weight_uom_id_uom_id_fkey" FOREIGN KEY ("weight_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD CONSTRAINT "inventory_item_uom_conversions_volume_uom_id_uom_id_fkey" FOREIGN KEY ("volume_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD CONSTRAINT "inventory_item_uom_conversions_size_uom_id_uom_id_fkey" FOREIGN KEY ("size_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_weight_uom_id_uom_id_fkey" FOREIGN KEY ("weight_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_net_weight_uom_id_uom_id_fkey" FOREIGN KEY ("net_weight_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_volume_uom_id_uom_id_fkey" FOREIGN KEY ("volume_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_size_uom_id_uom_id_fkey" FOREIGN KEY ("size_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."properties" ADD CONSTRAINT "properties_measure_chk" CHECK ("measure_id" is null or "type" = 'NUMBER');--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_data" ADD CONSTRAINT "supplier_item_purchasing_data_order_multiple_chk" CHECK ("order_multiple" > 0);--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD CONSTRAINT "chk_uom_decimals" CHECK ("decimals" between 0 and 3);--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD CONSTRAINT "chk_uom_standard_code" CHECK (not "is_standard" or "un_code" is not null);--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD CONSTRAINT "chk_uom_offset_derived" CHECK ("base_offset" is null or "base_unit_id" is not null);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."activities" TO public WITH CHECK (case activities.subject_type::text when 'PURCHASE' then exists (select 1 from commerce.purchases o where o.id = activities.subject_id and coalesce(((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false) and activities.legal_entity_id is null and activities.site_id is not distinct from o.site_id and activities.purchasing_organization_id is not distinct from o.purchasing_organization_id) when 'UOM' then exists (select 1 from commerce.uom o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) when 'UOM_DIMENSION' then exists (select 1 from commerce.uom_measures o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) when 'PROPERTY' then exists (select 1 from commerce.properties o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) else false end);