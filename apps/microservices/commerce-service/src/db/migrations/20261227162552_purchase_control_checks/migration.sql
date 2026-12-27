CREATE TABLE "commerce"."supplier_po_enrollment_site_terms" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_po_enrollment_id" uuid NOT NULL,
	"receiving_site_id" uuid NOT NULL,
	"payment_term_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_po_enrollment_site_terms" UNIQUE("supplier_po_enrollment_id","receiving_site_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollment_site_terms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" DROP CONSTRAINT "supplier_po_enrollments_payment_term_chk";--> statement-breakpoint
CREATE INDEX "idx_supplier_po_enrollment_site_terms_term" ON "commerce"."supplier_po_enrollment_site_terms" ("payment_term_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollment_site_terms" ADD CONSTRAINT "supplier_po_enrollment_site_terms_Gfd5iaEASu4M_fkey" FOREIGN KEY ("supplier_po_enrollment_id") REFERENCES "commerce"."supplier_po_enrollments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollment_site_terms" ADD CONSTRAINT "supplier_po_enrollment_site_terms_8X4l7ZmA508w_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_controls_chk" CHECK ("ordering"::text = 'ORDER_REQUIRED' or "confirmation"::text = 'NONE');--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" DROP CONSTRAINT "purchase_orders_payment_term_chk", ADD CONSTRAINT "purchase_orders_payment_term_chk" CHECK ("payment_term_id" is not null or "supplying_site_id" is not null);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" DROP CONSTRAINT "purchase_orders_invoice_expected_chk", ADD CONSTRAINT "purchase_orders_invoice_expected_chk" CHECK ("invoice_expected" or "supplying_site_id" is not null);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_po_enrollment_site_terms" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_po_enrollment_site_terms" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then false
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_po_enrollment_site_terms" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."supplier_po_enrollment_site_terms" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_po_enrollment_site_terms" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_po_enrollment_site_terms" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_po_enrollment_site_terms" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_po_enrollment_site_terms" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));