CREATE TABLE "commerce"."supplier_item_purchasing_orgs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_item_id" uuid NOT NULL,
	"lead_time_days" integer,
	"min_order_quantity" numeric(12,3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_item_purchasing_orgs_item" UNIQUE("supplier_item_id","purchasing_organization_id"),
	CONSTRAINT "supplier_item_purchasing_orgs_lead_time_chk" CHECK ("lead_time_days" between 0 and 365),
	CONSTRAINT "supplier_item_purchasing_orgs_min_order_chk" CHECK ("min_order_quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_orgs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."supplier_enrollments";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."supplier_enrollments";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."supplier_enrollments";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."supplier_enrollments";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."supplier_enrollments";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."supplier_quotation_sites";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."supplier_quotation_sites";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."supplier_quotation_sites";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."supplier_quotation_sites";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."supplier_quotation_sites";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" DROP CONSTRAINT "supplier_item_prices_U0H2gIukYIxf_fkey";--> statement-breakpoint
DROP TABLE "commerce"."supplier_enrollments";--> statement-breakpoint
DROP TABLE "commerce"."supplier_quotation_sites";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" DROP CONSTRAINT "supplier_site_items_lead_time_chk";--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_item_prices_site_from";--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_item_prices_site_open";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_item_prices_site";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_item_prices_quotation_site";--> statement-breakpoint
ALTER TABLE "commerce"."site_purchasing_settings" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
ALTER TABLE "commerce"."site_purchasing_settings" ADD COLUMN "quarantine_location_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD COLUMN "quotation_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" ADD COLUMN "posted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" ADD COLUMN "posted_by" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" ADD COLUMN "is_blocked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" ADD COLUMN "valid_from" date;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" ADD COLUMN "valid_to" date;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" DROP COLUMN "quotation_site_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" DROP COLUMN "lead_time_days";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" DROP COLUMN "is_lead_time_overridden";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" ALTER COLUMN "purchasing_organization_id" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_prices_from" ON "commerce"."supplier_item_prices" ("supplier_item_id","purchasing_organization_id","valid_from");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_prices_open" ON "commerce"."supplier_item_prices" ("supplier_item_id","purchasing_organization_id") WHERE "valid_to" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_supplier_item_prices_quotation" ON "commerce"."supplier_item_prices" ("quotation_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_purchasing_orgs_purchasing_org" ON "commerce"."supplier_item_purchasing_orgs" ("purchasing_organization_id");--> statement-breakpoint
ALTER TABLE "commerce"."site_purchasing_settings" ADD CONSTRAINT "site_purchasing_settings_zvbvGDl7PBw4_fkey" FOREIGN KEY ("quarantine_location_id") REFERENCES "commerce"."locations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD CONSTRAINT "supplier_item_prices_quotation_id_supplier_quotations_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "commerce"."supplier_quotations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_orgs" ADD CONSTRAINT "supplier_item_purchasing_orgs_VicdisR9qNEC_fkey" FOREIGN KEY ("supplier_item_id") REFERENCES "commerce"."supplier_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" ADD CONSTRAINT "supplier_site_items_validity_chk" CHECK ("valid_to" IS NULL OR "valid_from" IS NULL OR "valid_to" >= "valid_from");--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_item_purchasing_orgs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inventory_item_sites" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."site_purchasing_settings" TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."site_purchasing_settings" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."site_purchasing_settings" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_item_prices" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_item_prices" TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_item_prices" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_item_prices" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_site_items" TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_site_items" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_site_items" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));