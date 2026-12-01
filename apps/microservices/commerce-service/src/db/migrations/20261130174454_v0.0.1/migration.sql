CREATE TYPE "commerce"."supplier_payment_method" AS ENUM('BANK_TRANSFER', 'CHEQUE', 'CASH', 'UPI', 'CARD');--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."supplier_items";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."supplier_items";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."supplier_items";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."supplier_items";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."suppliers";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."suppliers";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."suppliers";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."suppliers";--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP CONSTRAINT "suppliers_default_payment_term_id_payment_terms_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" DROP CONSTRAINT "uq_purchase_items_purchase_item";--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP CONSTRAINT "ck_suppliers_default_currency_listed";--> statement-breakpoint
DROP INDEX "commerce"."idx_purchases_site";--> statement-breakpoint
DROP INDEX "commerce"."idx_purchases_site_open";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_item_prices_le";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_quotation_sites_owner_site";--> statement-breakpoint
DROP INDEX "commerce"."uq_suppliers_le_code";--> statement-breakpoint
DROP INDEX "commerce"."uq_suppliers_le_party";--> statement-breakpoint
DROP INDEX "commerce"."idx_suppliers_le";--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "approval_currency_code" varchar(3);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD COLUMN "party_tax_registration_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_legal_entities" ADD COLUMN "default_payment_method" "commerce"."supplier_payment_method";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_site_items" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" ADD COLUMN "posting_blocked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ALTER COLUMN "site_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ALTER COLUMN "purchasing_organization_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ALTER COLUMN "site_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "purchasing_organization_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "order_email_communication_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "order_phone_communication_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "payment_term_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "purchase_type" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "purchase_type" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "approval_enabled" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "approval_enabled" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "approver_user_ids" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "approver_user_ids" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "quality_check_enabled" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "quality_check_enabled" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "price_tolerance_pct" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "price_tolerance_pct" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "qty_tolerance_pct" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "qty_tolerance_pct" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "amount_tolerance" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ALTER COLUMN "amount_tolerance" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ALTER COLUMN "purchasing_organization_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_sites" ALTER COLUMN "purchasing_organization_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" ALTER COLUMN "purchasing_organization_id" SET NOT NULL;--> statement-breakpoint
DROP INDEX "commerce"."uq_purchase_orders_open_draft";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchase_orders_open_draft" ON "commerce"."purchase_orders" ("organization_id","site_id","supplier_id",coalesce("purchasing_group_id", '00000000-0000-0000-0000-000000000000'::uuid),"currency_code") WHERE "status" = 'DRAFT';--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_item_prices_site_from";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_prices_site_from" ON "commerce"."supplier_item_prices" ("supplier_item_id","purchasing_organization_id",coalesce("site_id", '00000000-0000-0000-0000-000000000000'::uuid),"valid_from");--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_item_prices_site_open";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_prices_site_open" ON "commerce"."supplier_item_prices" ("supplier_item_id","purchasing_organization_id",coalesce("site_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "valid_to" IS NULL;--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_quotations_supplier_number";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_quotations_supplier_number" ON "commerce"."supplier_quotations" ("purchasing_organization_id","supplier_id","quotation_number");--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD CONSTRAINT "uq_purchase_items_purchase_site_item" UNIQUE("purchase_id","site_id","inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_items_purchasing_group" ON "commerce"."purchase_items" ("purchasing_group_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_orders_purchasing_group" ON "commerce"."purchase_orders" ("purchasing_group_id");--> statement-breakpoint
CREATE INDEX "idx_purchases_purchasing_group" ON "commerce"."purchases" ("purchasing_group_id");--> statement-breakpoint
CREATE INDEX "idx_purchases_purchasing_org_open" ON "commerce"."purchases" ("organization_id","purchasing_organization_id") WHERE "status" = 'OPEN' and "receiving_closed_at" is null;--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_le" ON "commerce"."supplier_billing" ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_enrollments_purchasing_org" ON "commerce"."supplier_enrollments" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_prices_purchasing_org" ON "commerce"."supplier_item_prices" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_quotation_sites_purchasing_org" ON "commerce"."supplier_quotation_sites" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_quotations_purchasing_org" ON "commerce"."supplier_quotations" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_site_items_purchasing_org" ON "commerce"."supplier_site_items" ("purchasing_organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_suppliers_org_code" ON "commerce"."suppliers" ("organization_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_suppliers_org_party" ON "commerce"."suppliers" ("organization_id","party_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_N1VvYCVhCMwn_fkey" FOREIGN KEY ("party_tax_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" DROP CONSTRAINT "fk_supplier_enrollments_order_email", ADD CONSTRAINT "fk_supplier_enrollments_order_email" FOREIGN KEY ("order_email_communication_id") REFERENCES "commerce"."party_communications"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" DROP CONSTRAINT "fk_supplier_enrollments_order_phone", ADD CONSTRAINT "fk_supplier_enrollments_order_phone" FOREIGN KEY ("order_phone_communication_id") REFERENCES "commerce"."party_communications"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchasing_groups" ADD CONSTRAINT "purchasing_groups_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$');--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_item_allocations" TO public WITH CHECK (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_item_allocations" TO public USING (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_item_allocations" TO public USING (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_items" TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_items" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_items" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_order_schedule_lines" TO public WITH CHECK (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_order_schedule_lines" TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_order_schedule_lines" TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_order_items" TO public WITH CHECK (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_order_items" TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_order_items" TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."purchase_orders" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end) and (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_orders" TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_orders" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_orders" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_quotation_changes" TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_quotation_changes" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_quotation_changes" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (o.purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."purchases" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchases" TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchases" TO public USING (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchases" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (purchasing_group_id is null or string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing" TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing_holds" TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing_holds" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing_holds" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing_lines" TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing_lines" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing_lines" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_enrollments" TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_enrollments" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_enrollments" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_item_prices" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_item_prices" TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_item_prices" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_item_prices" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_quotation_items" TO public WITH CHECK (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_quotation_items" TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_quotation_items" TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_quotation_sites" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_quotation_sites" TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_quotation_sites" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_quotation_sites" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_quotations" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_quotations" TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_quotations" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_quotations" TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_site_items" TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_site_items" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_site_items" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)), false));