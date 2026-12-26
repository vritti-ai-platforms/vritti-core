CREATE TYPE "commerce"."customer_tax_liability" AS ENUM('LIABLE', 'EXEMPT');--> statement-breakpoint
CREATE TABLE "commerce"."customers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL,
	"distribution_channel_id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"payment_term_id" uuid,
	"tax_liability" "commerce"."customer_tax_liability" DEFAULT 'LIABLE'::"commerce"."customer_tax_liability" NOT NULL,
	"is_blocked" boolean DEFAULT false NOT NULL,
	"block_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_customers_channel_party" UNIQUE("sales_organization_id","distribution_channel_id","party_id"),
	CONSTRAINT "customers_block_chk" CHECK ("is_blocked" = ("block_reason" is not null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."customers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_customers_party" ON "commerce"."customers" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_customers_payment_term" ON "commerce"."customers" ("payment_term_id");--> statement-breakpoint
ALTER TABLE "commerce"."customers" ADD CONSTRAINT "customers_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."customers" ADD CONSTRAINT "customers_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customers" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."customers" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."customers" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."customers" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_le" ON "commerce"."customers" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org" USING (false);--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."customers" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."customers" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."customers" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));