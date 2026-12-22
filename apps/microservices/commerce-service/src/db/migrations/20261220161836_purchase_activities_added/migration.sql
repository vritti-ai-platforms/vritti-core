CREATE TYPE "commerce"."activity_actor_type" AS ENUM('USER', 'SYSTEM');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_activity_action" AS ENUM('CREATED', 'NOTES_CHANGED', 'SUBMITTED', 'WITHDRAWN', 'APPROVED', 'REJECTED', 'QUOTATIONS_REQUIRED', 'QUOTATIONS_NOT_REQUIRED', 'MIN_QUOTATIONS_CHANGED', 'ITEMS_ADDED', 'ITEM_CHANGED', 'ITEMS_REMOVED', 'ITEMS_NEEDED_BY_SET', 'ITEMS_ORDER_DATE_SET', 'CLOSED', 'CANCELLED', 'COMPLETED');--> statement-breakpoint
CREATE TABLE "commerce"."purchase_activities" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"actor_type" "commerce"."activity_actor_type" NOT NULL,
	"actor_id" uuid,
	"params" jsonb NOT NULL,
	"changes" jsonb DEFAULT '[]' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"purchase_id" uuid NOT NULL,
	"action" "commerce"."purchase_activity_action" NOT NULL,
	CONSTRAINT "purchase_activities_actor_chk" CHECK (("actor_type" = 'USER') = ("actor_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_activities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
CREATE INDEX "idx_purchase_activities_purchase" ON "commerce"."purchase_activities" ("purchase_id","id");--> statement-breakpoint
ALTER TABLE "commerce"."purchase_activities" ADD CONSTRAINT "purchase_activities_purchase_id_purchases_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "commerce"."purchases"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_activities" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_activities" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_activities" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_activities" AS RESTRICTIVE FOR UPDATE TO public USING (false);--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_activities" AS RESTRICTIVE FOR DELETE TO public USING (false);