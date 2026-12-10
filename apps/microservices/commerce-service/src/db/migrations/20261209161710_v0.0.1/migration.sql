CREATE TYPE "commerce"."supplier_quotation_posting_change_kind" AS ENUM('SUPPLIER_ITEM_CREATED', 'SUPPLIER_ITEM_CODE_SET', 'MRP_CREATED');--> statement-breakpoint
CREATE TABLE "commerce"."supplier_quotation_posting_changes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"quotation_id" uuid NOT NULL,
	"kind" "commerce"."supplier_quotation_posting_change_kind" NOT NULL,
	"supplier_item_id" uuid,
	"mrp_id" uuid,
	"previous_supplier_item_code" varchar(100),
	"supplier_item_code" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_quotation_posting_changes_kind_chk" CHECK (case "kind"
        when 'MRP_CREATED' then "mrp_id" is not null and "supplier_item_id" is null
        else "supplier_item_id" is not null and "mrp_id" is null
      end)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD COLUMN "mrp" bigint;--> statement-breakpoint
DROP INDEX "commerce"."uq_supplier_quotation_items_item_uom_mrp";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_quotation_items_item_uom_mrp" ON "commerce"."supplier_quotation_items" ("quotation_id","inventory_item_id","uom_id",coalesce("mrp", -1));--> statement-breakpoint
CREATE INDEX "idx_supplier_quotation_posting_changes_quotation" ON "commerce"."supplier_quotation_posting_changes" ("quotation_id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD CONSTRAINT "supplier_quotation_posting_changes_DgYP4fud1l5e_fkey" FOREIGN KEY ("quotation_id") REFERENCES "commerce"."supplier_quotations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD CONSTRAINT "supplier_quotation_posting_changes_tzXeYt4KtUtT_fkey" FOREIGN KEY ("supplier_item_id") REFERENCES "commerce"."supplier_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD CONSTRAINT "supplier_quotation_posting_changes_s7eKfwZnSj0C_fkey" FOREIGN KEY ("mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_quotation_posting_changes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_quotation_posting_changes" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_quotation_posting_changes" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_quotation_posting_changes" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_quotation_posting_changes" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));