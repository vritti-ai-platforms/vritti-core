CREATE TYPE "core"."user_profile_change_type" AS ENUM('BASELINE', 'CREATED', 'UPDATED');--> statement-breakpoint
CREATE TABLE "core"."user_profile_changes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "core"."user_profile_change_type" NOT NULL,
	"changes" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "core"."user_profile_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_user_profile_changes_user" ON "core"."user_profile_changes" ("user_id","id");--> statement-breakpoint
ALTER TABLE "core"."user_profile_changes" ADD CONSTRAINT "user_profile_changes_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."user_profile_changes" ADD CONSTRAINT "user_profile_changes_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "core"."users"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."user_profile_changes" AS PERMISSIVE FOR ALL TO public USING (nullif(current_setting('app.org_id', true), '') is null or "core"."user_profile_changes"."organization_id" = (select nullif(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "append_only_update" ON "core"."user_profile_changes" AS RESTRICTIVE FOR UPDATE TO public USING (false);--> statement-breakpoint
CREATE POLICY "append_only_delete" ON "core"."user_profile_changes" AS RESTRICTIVE FOR DELETE TO public USING (false);