CREATE TYPE "commerce"."purchase_approval_change_type" AS ENUM('SUBMITTED', 'WITHDRAWN', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_approval_status" AS ENUM('DRAFT', 'SUBMITTED', 'REJECTED', 'APPROVED');--> statement-breakpoint
CREATE TABLE "commerce"."purchase_approval_changes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_id" uuid NOT NULL,
	"type" "commerce"."purchase_approval_change_type" NOT NULL,
	"reason" text,
	"changed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchase_approval_changes_reason_chk" CHECK ("type"::text <> 'REJECTED' or "reason" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_approval_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD COLUMN "approval_status" "commerce"."purchase_approval_status" DEFAULT 'APPROVED'::"commerce"."purchase_approval_status" NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_purchase_approval_changes_purchase" ON "commerce"."purchase_approval_changes" ("purchase_id","created_at");--> statement-breakpoint
ALTER TABLE "commerce"."purchase_approval_changes" ADD CONSTRAINT "purchase_approval_changes_purchase_id_purchases_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "commerce"."purchases"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD CONSTRAINT "purchases_approval_chk" CHECK ("site_id" is not null or "approval_status" = 'APPROVED');--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD CONSTRAINT "purchases_approved_to_close_chk" CHECK ("status"::text not in ('CLOSED', 'COMPLETED') or "approval_status" = 'APPROVED');--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_approval_changes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_approval_changes" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_approval_changes" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_approval_changes" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_approval_changes" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false)));