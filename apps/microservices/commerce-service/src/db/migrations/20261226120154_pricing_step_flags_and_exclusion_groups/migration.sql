CREATE TYPE "commerce"."price_exclusion_procedure" AS ENUM('BEST_BETWEEN_ELEMENTS', 'LEAST_BETWEEN_ELEMENTS', 'BEST_BETWEEN_GROUPS', 'LEAST_BETWEEN_GROUPS', 'EXCLUSIVE');--> statement-breakpoint
CREATE TABLE "commerce"."price_exclusion_group_elements" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"price_exclusion_group_id" uuid NOT NULL,
	"price_element_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_price_exclusion_group_elements" UNIQUE("price_exclusion_group_id","price_element_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."price_exclusion_group_elements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."price_exclusion_groups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_price_exclusion_groups_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_price_exclusion_groups_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "price_exclusion_groups_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."price_exclusion_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."pricing_scheme_exclusions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"pricing_scheme_id" uuid NOT NULL,
	"sort_order" integer NOT NULL,
	"procedure" "commerce"."price_exclusion_procedure" NOT NULL,
	"price_exclusion_group_id" uuid NOT NULL,
	"second_price_exclusion_group_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_pricing_scheme_exclusions_order" UNIQUE("pricing_scheme_id","sort_order"),
	CONSTRAINT "pricing_scheme_exclusions_second_group_chk" CHECK (("procedure" in ('BEST_BETWEEN_GROUPS', 'LEAST_BETWEEN_GROUPS', 'EXCLUSIVE')) = ("second_price_exclusion_group_id" is not null)),
	CONSTRAINT "pricing_scheme_exclusions_distinct_groups_chk" CHECK ("second_price_exclusion_group_id" is null or "second_price_exclusion_group_id" <> "price_exclusion_group_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_exclusions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_steps" ADD COLUMN "is_manual" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_steps" ADD COLUMN "is_required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_steps" ADD COLUMN "is_statistical" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_price_exclusion_group_elements_element" ON "commerce"."price_exclusion_group_elements" ("price_element_id");--> statement-breakpoint
CREATE INDEX "idx_pricing_scheme_exclusions_group" ON "commerce"."pricing_scheme_exclusions" ("price_exclusion_group_id");--> statement-breakpoint
CREATE INDEX "idx_pricing_scheme_exclusions_second_group" ON "commerce"."pricing_scheme_exclusions" ("second_price_exclusion_group_id");--> statement-breakpoint
ALTER TABLE "commerce"."price_exclusion_group_elements" ADD CONSTRAINT "price_exclusion_group_elements_fun8H4uK9cJ5_fkey" FOREIGN KEY ("price_exclusion_group_id") REFERENCES "commerce"."price_exclusion_groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."price_exclusion_group_elements" ADD CONSTRAINT "price_exclusion_group_elements_05z1skvzYK6T_fkey" FOREIGN KEY ("price_element_id") REFERENCES "commerce"."price_elements"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_exclusions" ADD CONSTRAINT "pricing_scheme_exclusions_Fxh1PW1RIsWv_fkey" FOREIGN KEY ("pricing_scheme_id") REFERENCES "commerce"."pricing_schemes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_exclusions" ADD CONSTRAINT "pricing_scheme_exclusions_LwWgBvjjLdiD_fkey" FOREIGN KEY ("price_exclusion_group_id") REFERENCES "commerce"."price_exclusion_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_exclusions" ADD CONSTRAINT "pricing_scheme_exclusions_ovVelzxiRSeS_fkey" FOREIGN KEY ("second_price_exclusion_group_id") REFERENCES "commerce"."price_exclusion_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_steps" ADD CONSTRAINT "pricing_scheme_steps_flags_chk" CHECK ("kind" = 'ELEMENT' or not ("is_manual" or "is_required" or "is_statistical"));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."price_exclusion_group_elements" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."price_exclusion_groups" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."pricing_scheme_exclusions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));