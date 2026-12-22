CREATE TYPE "commerce"."activity_subject_type" AS ENUM('PURCHASE', 'UOM', 'UOM_DIMENSION');--> statement-breakpoint
CREATE TABLE "commerce"."activities" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"subject_type" "commerce"."activity_subject_type" NOT NULL,
	"subject_id" uuid NOT NULL,
	"subject_name" varchar(200) NOT NULL,
	"legal_entity_id" uuid,
	"site_id" uuid,
	"purchasing_organization_id" uuid,
	"action" varchar(64) NOT NULL,
	"actor_type" "commerce"."activity_actor_type" NOT NULL,
	"actor_id" uuid,
	"with_ai" boolean DEFAULT false NOT NULL,
	"params" jsonb NOT NULL,
	"changes" jsonb DEFAULT '[]' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activities_actor_chk" CHECK (("actor_type" = 'USER') = ("actor_id" is not null)),
	CONSTRAINT "activities_action_chk" CHECK (starts_with("action", lower("subject_type"::text) || '.'))
);
--> statement-breakpoint
ALTER TABLE "commerce"."activities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_activities_subject" ON "commerce"."activities" ("subject_type","subject_id","id");--> statement-breakpoint
CREATE INDEX "idx_activities_org" ON "commerce"."activities" ("organization_id","id");--> statement-breakpoint
CREATE INDEX "idx_activities_actor" ON "commerce"."activities" ("actor_id","id") WHERE "actor_id" is not null;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."activities" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."activities" AS RESTRICTIVE FOR SELECT TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then coalesce((activities.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or (activities.site_id is null and (activities.legal_entity_id is null or activities.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) and (activities.purchasing_organization_id is null or activities.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]))), false)
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then coalesce((activities.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null), false)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then coalesce((activities.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or (activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null), false)
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then coalesce((activities.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or (activities.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])) or (activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null), false)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."activities" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (coalesce((activities.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)) or (activities.site_id is null and (activities.legal_entity_id is null or activities.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) and (activities.purchasing_organization_id is null or activities.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."activities" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (coalesce((activities.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null), false));--> statement-breakpoint
CREATE POLICY "reach_read_sg" ON "commerce"."activities" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site_group" USING (coalesce((activities.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])) or (activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null), false));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."activities" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (coalesce((activities.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)) or (activities.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])) or (activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null), false));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."activities" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (case activities.subject_type when 'PURCHASE' then exists (select 1 from commerce.purchases o where o.id = activities.subject_id and coalesce(((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false) and activities.legal_entity_id is null and activities.site_id is not distinct from o.site_id and activities.purchasing_organization_id is not distinct from o.purchasing_organization_id) when 'UOM' then exists (select 1 from commerce.uom o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) when 'UOM_DIMENSION' then exists (select 1 from commerce.uom_dimensions o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) else false end);--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."activities" AS RESTRICTIVE FOR UPDATE TO public USING (false);--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."activities" AS RESTRICTIVE FOR DELETE TO public USING (false);