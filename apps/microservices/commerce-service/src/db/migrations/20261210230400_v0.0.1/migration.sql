ALTER TABLE "commerce"."supplier_sourcing_rules" RENAME TO "inventory_item_sourcing_rules";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP CONSTRAINT "supplier_sourcing_rules_validity_chk";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP CONSTRAINT "supplier_sourcing_rules_state_chk";--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_sourcing_rules_preferred";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_sourcing_rules_site";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_sourcing_rules_item";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_sourcing_rules_le";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD COLUMN "supplier_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_inventory_item_sourcing_rules_preferred" ON "commerce"."inventory_item_sourcing_rules" ("inventory_item_id","site_id") WHERE is_preferred = true;--> statement-breakpoint
CREATE INDEX "idx_inventory_item_sourcing_rules_site" ON "commerce"."inventory_item_sourcing_rules" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_sourcing_rules_item" ON "commerce"."inventory_item_sourcing_rules" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_sourcing_rules_supplier" ON "commerce"."inventory_item_sourcing_rules" ("supplier_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_sourcing_rules_le" ON "commerce"."inventory_item_sourcing_rules" ("legal_entity_id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD CONSTRAINT "inventory_item_sourcing_rules_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD CONSTRAINT "inventory_item_sourcing_rules_validity_chk" CHECK ("valid_to" IS NULL OR "valid_from" IS NULL OR "valid_to" >= "valid_from");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD CONSTRAINT "inventory_item_sourcing_rules_state_chk" CHECK (NOT ("is_preferred" AND "is_blocked"));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inventory_item_sourcing_rules" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inventory_item_sourcing_rules" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."inventory_item_sourcing_rules" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));