CREATE TABLE "commerce"."purchasing_groups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255),
	"phone" varchar(50),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchasing_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_legal_entities" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"default_payment_term_id" uuid NOT NULL,
	"party_bank_account_id" uuid,
	"payment_blocked" boolean DEFAULT false NOT NULL,
	"posting_blocked" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_legal_entities" UNIQUE("supplier_id","legal_entity_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_legal_entities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_purchasing_orgs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"currency_codes" varchar(3)[] NOT NULL,
	"payment_term_id" uuid NOT NULL,
	"purchase_type" "commerce"."purchase_type" DEFAULT 'STANDARD'::"commerce"."purchase_type" NOT NULL,
	"approval_enabled" boolean DEFAULT false NOT NULL,
	"approver_user_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"approval_threshold" bigint,
	"quality_check_enabled" boolean DEFAULT false NOT NULL,
	"price_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL,
	"qty_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL,
	"amount_tolerance" bigint DEFAULT 0 NOT NULL,
	"order_relationship_id" uuid,
	"order_email_communication_id" uuid,
	"order_phone_communication_id" uuid,
	"incoterms" varchar(3),
	"incoterms_place" varchar(100),
	"min_order_value" bigint,
	"confirmation_required" boolean DEFAULT false NOT NULL,
	"purchasing_blocked" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_purchasing_orgs" UNIQUE("supplier_id","purchasing_organization_id"),
	CONSTRAINT "supplier_purchasing_orgs_default_currency_chk" CHECK ("currency_code" = ANY("currency_codes")),
	CONSTRAINT "supplier_purchasing_orgs_approvers_chk" CHECK (NOT "approval_enabled" OR cardinality("approver_user_ids") > 0),
	CONSTRAINT "supplier_purchasing_orgs_tolerances_chk" CHECK ("price_tolerance_pct" >= 0 AND "qty_tolerance_pct" >= 0 AND "amount_tolerance" >= 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_purchasing_orgs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD COLUMN "purchasing_group_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD COLUMN "site_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD COLUMN "purchasing_group_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "purchasing_group_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD COLUMN "purchasing_group_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_enrollments" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_sites" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" ADD COLUMN "purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid);--> statement-breakpoint
CREATE INDEX "idx_purchase_items_site" ON "commerce"."purchase_items" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_orders_purchasing_org" ON "commerce"."purchase_orders" ("organization_id","purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_purchases_purchasing_org" ON "commerce"."purchases" ("organization_id","purchasing_organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchasing_groups_org_code" ON "commerce"."purchasing_groups" ("organization_id","code");--> statement-breakpoint
CREATE INDEX "idx_purchasing_groups_org" ON "commerce"."purchasing_groups" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_legal_entities_le" ON "commerce"."supplier_legal_entities" ("organization_id","legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_purchasing_orgs_purchasing_org" ON "commerce"."supplier_purchasing_orgs" ("organization_id","purchasing_organization_id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD CONSTRAINT "inventory_item_sites_cFKsSUzyGfFQ_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD CONSTRAINT "purchase_items_purchasing_group_id_purchasing_groups_id_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD CONSTRAINT "purchase_orders_purchasing_group_id_purchasing_groups_id_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD CONSTRAINT "purchases_purchasing_group_id_purchasing_groups_id_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_legal_entities" ADD CONSTRAINT "supplier_legal_entities_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_legal_entities" ADD CONSTRAINT "supplier_legal_entities_E7LW17j0btYN_fkey" FOREIGN KEY ("default_payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_legal_entities" ADD CONSTRAINT "fk_supplier_legal_entities_bank_account" FOREIGN KEY ("party_bank_account_id") REFERENCES "commerce"."party_bank_accounts"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_purchasing_orgs" ADD CONSTRAINT "supplier_purchasing_orgs_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_purchasing_orgs" ADD CONSTRAINT "supplier_purchasing_orgs_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_purchasing_orgs" ADD CONSTRAINT "fk_supplier_purchasing_orgs_order_relationship" FOREIGN KEY ("order_relationship_id") REFERENCES "commerce"."party_relationships"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_purchasing_orgs" ADD CONSTRAINT "fk_supplier_purchasing_orgs_order_email" FOREIGN KEY ("order_email_communication_id") REFERENCES "commerce"."party_communications"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_purchasing_orgs" ADD CONSTRAINT "fk_supplier_purchasing_orgs_order_phone" FOREIGN KEY ("order_phone_communication_id") REFERENCES "commerce"."party_communications"("id") ON DELETE SET NULL;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchasing_groups" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_legal_entities" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_legal_entities" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_legal_entities" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_legal_entities" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_legal_entities" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_purchasing_orgs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_purchasing_orgs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_purchasing_orgs" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_purchasing_orgs" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."attribute_template_values" TO public WITH CHECK (exists (select 1 from commerce.attribute_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."attribute_template_values" TO public USING (exists (select 1 from commerce.attribute_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."attribute_template_values" TO public USING (exists (select 1 from commerce.attribute_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."attribute_templates" TO public USING (
  case
    -- a site: org-owned rows, its own LE's rows, its own rows
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    -- a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    -- an LE: org-owned rows, its own rows, and everything its sites own
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
    -- the org workspace: every row in the organization
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."attribute_templates" TO public WITH CHECK (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."attribute_templates" TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."attribute_templates" TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."cart_items" TO public WITH CHECK (exists (select 1 from commerce.carts o where o.id = cart_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."cart_items" TO public USING (exists (select 1 from commerce.carts o where o.id = cart_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."cart_items" TO public USING (exists (select 1 from commerce.carts o where o.id = cart_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "cart_reach" ON "commerce"."carts" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "cart_reach_insert" ON "commerce"."carts" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "cart_reach_update" ON "commerce"."carts" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "cart_reach_delete" ON "commerce"."carts" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_channel_reach" ON "commerce"."catalog_channels" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_channel_reach_insert" ON "commerce"."catalog_channels" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_channel_reach_update" ON "commerce"."catalog_channels" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_channel_reach_delete" ON "commerce"."catalog_channels" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."catalog_currencies" TO public WITH CHECK (exists (select 1 from commerce.catalogs o where o.id = catalog_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."catalog_currencies" TO public USING (exists (select 1 from commerce.catalogs o where o.id = catalog_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."catalog_currencies" TO public USING (exists (select 1 from commerce.catalogs o where o.id = catalog_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."catalog_listing_channel_exclusions" TO public WITH CHECK (exists (select 1 from commerce.catalog_channels o where o.id = catalog_channel_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."catalog_listing_channel_exclusions" TO public USING (exists (select 1 from commerce.catalog_channels o where o.id = catalog_channel_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."catalog_listing_channel_exclusions" TO public USING (exists (select 1 from commerce.catalog_channels o where o.id = catalog_channel_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "catalog_listing_price_reach" ON "commerce"."catalog_listing_prices" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_listing_price_reach_insert" ON "commerce"."catalog_listing_prices" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_listing_price_reach_update" ON "commerce"."catalog_listing_prices" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_listing_price_reach_delete" ON "commerce"."catalog_listing_prices" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_listing_reach" ON "commerce"."catalog_listings" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_listing_reach_insert" ON "commerce"."catalog_listings" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_listing_reach_update" ON "commerce"."catalog_listings" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_listing_reach_delete" ON "commerce"."catalog_listings" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_reach" ON "commerce"."catalogs" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_reach_insert" ON "commerce"."catalogs" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_reach_update" ON "commerce"."catalogs" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "catalog_reach_delete" ON "commerce"."catalogs" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."dimension_template_values" TO public WITH CHECK (exists (select 1 from commerce.dimension_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."dimension_template_values" TO public USING (exists (select 1 from commerce.dimension_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."dimension_template_values" TO public USING (exists (select 1 from commerce.dimension_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."dimension_templates" TO public USING (
  case
    -- a site: org-owned rows, its own LE's rows, its own rows
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    -- a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    -- an LE: org-owned rows, its own rows, and everything its sites own
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
    -- the org workspace: every row in the organization
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."dimension_templates" TO public WITH CHECK (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."dimension_templates" TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."dimension_templates" TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."goods_receipt_items" TO public WITH CHECK (exists (select 1 from commerce.goods_receipts o where o.id = goods_receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."goods_receipt_items" TO public USING (exists (select 1 from commerce.goods_receipts o where o.id = goods_receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."goods_receipt_items" TO public USING (exists (select 1 from commerce.goods_receipts o where o.id = goods_receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."goods_receipt_line_items" TO public WITH CHECK (exists (select 1 from commerce.goods_receipt_lines p join commerce.goods_receipt_items p2 on p2.id = p.goods_receipt_item_id join commerce.goods_receipts o on o.id = p2.goods_receipt_id where p.id = goods_receipt_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."goods_receipt_line_items" TO public USING (exists (select 1 from commerce.goods_receipt_lines p join commerce.goods_receipt_items p2 on p2.id = p.goods_receipt_item_id join commerce.goods_receipts o on o.id = p2.goods_receipt_id where p.id = goods_receipt_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."goods_receipt_line_items" TO public USING (exists (select 1 from commerce.goods_receipt_lines p join commerce.goods_receipt_items p2 on p2.id = p.goods_receipt_item_id join commerce.goods_receipts o on o.id = p2.goods_receipt_id where p.id = goods_receipt_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."goods_receipt_lines" TO public WITH CHECK (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."goods_receipt_lines" TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."goods_receipt_lines" TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."goods_receipt_lots" TO public WITH CHECK (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."goods_receipt_lots" TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."goods_receipt_lots" TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."goods_receipts" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."goods_receipts" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."goods_receipts" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."goods_receipts" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."inbound_deliveries" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inbound_deliveries" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inbound_deliveries" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."inbound_deliveries" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inbound_delivery_lines" TO public WITH CHECK (exists (select 1 from commerce.inbound_deliveries o where o.id = inbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inbound_delivery_lines" TO public USING (exists (select 1 from commerce.inbound_deliveries o where o.id = inbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."inbound_delivery_lines" TO public USING (exists (select 1 from commerce.inbound_deliveries o where o.id = inbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."inventory_item_ledger" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inventory_item_ledger" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inventory_item_ledger" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."inventory_item_ledger" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."inventory_item_locations" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inventory_item_locations" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inventory_item_locations" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."inventory_item_locations" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inventory_item_quant_costs" TO public WITH CHECK (exists (select 1 from commerce.inventory_item_quants o where o.id = quant_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inventory_item_quant_costs" TO public USING (exists (select 1 from commerce.inventory_item_quants o where o.id = quant_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."inventory_item_quant_costs" TO public USING (exists (select 1 from commerce.inventory_item_quants o where o.id = quant_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."inventory_item_quants" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inventory_item_quants" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inventory_item_quants" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."inventory_item_quants" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."inventory_item_sites" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."inventory_item_sites" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."inventory_item_sites" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."inventory_item_sites" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."locations" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."locations" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."locations" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."locations" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_attribute_values" TO public WITH CHECK (exists (select 1 from commerce.offering_attributes p join commerce.offerings o on o.id = p.offering_id where p.id = attribute_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_attribute_values" TO public USING (exists (select 1 from commerce.offering_attributes p join commerce.offerings o on o.id = p.offering_id where p.id = attribute_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_attribute_values" TO public USING (exists (select 1 from commerce.offering_attributes p join commerce.offerings o on o.id = p.offering_id where p.id = attribute_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_attributes" TO public WITH CHECK (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_attributes" TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_attributes" TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_dimension_values" TO public WITH CHECK (exists (select 1 from commerce.offering_dimensions p join commerce.offerings o on o.id = p.offering_id where p.id = dimension_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_dimension_values" TO public USING (exists (select 1 from commerce.offering_dimensions p join commerce.offerings o on o.id = p.offering_id where p.id = dimension_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_dimension_values" TO public USING (exists (select 1 from commerce.offering_dimensions p join commerce.offerings o on o.id = p.offering_id where p.id = dimension_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_dimensions" TO public WITH CHECK (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_dimensions" TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_dimensions" TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_bom" TO public WITH CHECK (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_bom" TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_bom" TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_variant_attribute_values" TO public WITH CHECK (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_variant_attribute_values" TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_variant_attribute_values" TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_variant_values" TO public WITH CHECK (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_variant_values" TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_variant_values" TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offering_variants" TO public WITH CHECK (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offering_variants" TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offering_variants" TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."offerings" TO public USING (
  case
    -- a site: org-owned rows, its own LE's rows, its own rows
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    -- a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    -- an LE: org-owned rows, its own rows, and everything its sites own
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
    -- the org workspace: every row in the organization
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."offerings" TO public WITH CHECK (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."offerings" TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."offerings" TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_item_allocations" TO public WITH CHECK (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_item_allocations" TO public USING (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_item_allocations" TO public USING (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_items" TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_items" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_items" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_order_schedule_lines" TO public WITH CHECK (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_order_schedule_lines" TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_order_schedule_lines" TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_order_items" TO public WITH CHECK (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_order_items" TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_order_items" TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."purchase_orders" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_orders" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_orders" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."purchase_orders" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchase_quotation_changes" TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchase_quotation_changes" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."purchase_quotation_changes" TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."purchases" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."purchases" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."purchases" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."purchases" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."site_purchasing_settings" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."site_purchasing_settings" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."site_purchasing_settings" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."site_purchasing_settings" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."stock_adjustment_line_items" TO public WITH CHECK (exists (select 1 from commerce.stock_adjustment_lines p join commerce.stock_adjustments o on o.id = p.stock_adjustment_id where p.id = stock_adjustment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."stock_adjustment_line_items" TO public USING (exists (select 1 from commerce.stock_adjustment_lines p join commerce.stock_adjustments o on o.id = p.stock_adjustment_id where p.id = stock_adjustment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."stock_adjustment_line_items" TO public USING (exists (select 1 from commerce.stock_adjustment_lines p join commerce.stock_adjustments o on o.id = p.stock_adjustment_id where p.id = stock_adjustment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."stock_adjustment_lines" TO public WITH CHECK (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."stock_adjustment_lines" TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."stock_adjustment_lines" TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."stock_adjustment_lots" TO public WITH CHECK (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."stock_adjustment_lots" TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."stock_adjustment_lots" TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."stock_adjustments" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."stock_adjustments" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."stock_adjustments" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."stock_adjustments" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_billing" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing_holds" TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing_holds" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing_holds" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_billing_lines" TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_billing_lines" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_billing_lines" TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_enrollments" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_enrollments" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_enrollments" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."supplier_enrollments" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_item_prices" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end)), false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_item_prices" TO public WITH CHECK (coalesce((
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
ALTER POLICY "owner_update" ON "commerce"."supplier_item_prices" TO public USING (coalesce((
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
ALTER POLICY "owner_delete" ON "commerce"."supplier_item_prices" TO public USING (coalesce((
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
ALTER POLICY "owner_insert" ON "commerce"."supplier_quotation_items" TO public WITH CHECK (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end) or (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_quotation_items" TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end) or (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end), false)));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_quotation_items" TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end) or (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end), false)));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_quotation_sites" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end)), false) or (cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and owner_site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_quotation_sites" TO public WITH CHECK (coalesce((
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
ALTER POLICY "owner_update" ON "commerce"."supplier_quotation_sites" TO public USING (coalesce((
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
ALTER POLICY "owner_delete" ON "commerce"."supplier_quotation_sites" TO public USING (coalesce((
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
ALTER POLICY "reach_read" ON "commerce"."supplier_quotations" TO public USING (
  case
    -- a site: org-owned rows, its own LE's rows, its own rows
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and (id in (select l.quotation_id from commerce.supplier_quotation_sites l)))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    -- a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    -- an LE: org-owned rows, its own rows, and everything its sites own
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
    -- the org workspace: every row in the organization
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_quotations" TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end) or (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end), false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_quotations" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end) or (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end), false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_quotations" TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end) or (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end), false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."supplier_site_items" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_site_items" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_site_items" TO public USING (coalesce(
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
ALTER POLICY "owner_delete" ON "commerce"."supplier_site_items" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."supplier_items" TO public WITH CHECK ((exists (select 1 from commerce.suppliers o where o.id = supplier_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)) or (coalesce(cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and exists (select 1 from commerce.supplier_enrollments l
    where l.supplier_id = supplier_items.supplier_id and l.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and l.is_active) and not exists (select 1 from commerce.site_purchasing_settings f
    where f.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and f.supplier_items_required) and not exists (select 1 from commerce.inventory_item_sites f
    where f.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and f.supplier_items_required and f.inventory_item_id = supplier_items.inventory_item_id), false)));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."supplier_items" TO public USING (exists (select 1 from commerce.suppliers o where o.id = supplier_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."supplier_items" TO public USING (exists (select 1 from commerce.suppliers o where o.id = supplier_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."suppliers" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."suppliers" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."suppliers" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."suppliers" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));