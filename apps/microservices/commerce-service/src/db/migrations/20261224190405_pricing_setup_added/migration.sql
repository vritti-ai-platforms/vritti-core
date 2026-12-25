CREATE TYPE "commerce"."price_calculation" AS ENUM('PERCENT', 'AMOUNT_PER_UNIT');--> statement-breakpoint
CREATE TYPE "commerce"."price_element_kind" AS ENUM('PRICE', 'DISCOUNT', 'SURCHARGE');--> statement-breakpoint
CREATE TYPE "commerce"."price_element_source" AS ENUM('RECORD', 'MRP', 'COST');--> statement-breakpoint
CREATE TYPE "commerce"."price_search_what" AS ENUM('ITEM', 'CATEGORY', 'EVERYTHING');--> statement-breakpoint
CREATE TYPE "commerce"."price_search_who" AS ENUM('CUSTOMER', 'SITE', 'PRICE_LIST', 'EVERYONE');--> statement-breakpoint
CREATE TYPE "commerce"."pricing_scheme_step_kind" AS ENUM('ELEMENT', 'SUBTOTAL');--> statement-breakpoint
CREATE TABLE "commerce"."price_elements" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"kind" "commerce"."price_element_kind" NOT NULL,
	"source" "commerce"."price_element_source" NOT NULL,
	"calculation" "commerce"."price_calculation" NOT NULL,
	"price_search_sequence_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_price_elements_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_price_elements_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "price_elements_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "price_elements_price_per_unit_chk" CHECK ("kind" <> 'PRICE' or "calculation" = 'AMOUNT_PER_UNIT'),
	CONSTRAINT "price_elements_source_kind_chk" CHECK ("kind" = 'PRICE' or "source" = 'RECORD'),
	CONSTRAINT "price_elements_sequence_chk" CHECK (("source" = 'RECORD') = ("price_search_sequence_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."price_lists" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_price_lists_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_price_lists_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "price_lists_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."price_lists" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."price_search_sequence_steps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"price_search_sequence_id" uuid NOT NULL,
	"sort_order" integer NOT NULL,
	"who" "commerce"."price_search_who" NOT NULL,
	"what" "commerce"."price_search_what" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_price_search_sequence_steps_sequence_key" UNIQUE("price_search_sequence_id","who","what")
);
--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."price_search_sequences" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_price_search_sequences_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_price_search_sequences_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "price_search_sequences_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequences" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."pricing_scheme_steps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"pricing_scheme_id" uuid NOT NULL,
	"step_number" integer NOT NULL,
	"kind" "commerce"."pricing_scheme_step_kind" NOT NULL,
	"price_element_id" uuid,
	"label" varchar(100),
	"from_step_number" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_pricing_scheme_steps_scheme_step" UNIQUE("pricing_scheme_id","step_number"),
	CONSTRAINT "pricing_scheme_steps_step_number_chk" CHECK ("step_number" > 0),
	CONSTRAINT "pricing_scheme_steps_kind_chk" CHECK (case
            when "kind" = 'ELEMENT' then "price_element_id" is not null and "label" is null
            else "price_element_id" is null and "label" is not null
          end),
	CONSTRAINT "pricing_scheme_steps_from_step_chk" CHECK ("from_step_number" is null or ("from_step_number" > 0 and "from_step_number" < "step_number"))
);
--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_steps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."pricing_schemes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_pricing_schemes_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_pricing_schemes_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "pricing_schemes_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."pricing_schemes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_price_elements_sequence" ON "commerce"."price_elements" ("price_search_sequence_id");--> statement-breakpoint
CREATE INDEX "idx_price_search_sequence_steps_sequence" ON "commerce"."price_search_sequence_steps" ("price_search_sequence_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_pricing_scheme_steps_element" ON "commerce"."pricing_scheme_steps" ("price_element_id");--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ADD CONSTRAINT "price_elements_sK7eRam6J1s6_fkey" FOREIGN KEY ("price_search_sequence_id") REFERENCES "commerce"."price_search_sequences"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ADD CONSTRAINT "price_search_sequence_steps_zCF0EldTER8x_fkey" FOREIGN KEY ("price_search_sequence_id") REFERENCES "commerce"."price_search_sequences"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_steps" ADD CONSTRAINT "pricing_scheme_steps_pricing_scheme_id_pricing_schemes_id_fkey" FOREIGN KEY ("pricing_scheme_id") REFERENCES "commerce"."pricing_schemes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."pricing_scheme_steps" ADD CONSTRAINT "pricing_scheme_steps_price_element_id_price_elements_id_fkey" FOREIGN KEY ("price_element_id") REFERENCES "commerce"."price_elements"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."price_elements" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."price_lists" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."price_search_sequence_steps" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."price_search_sequences" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."pricing_scheme_steps" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."pricing_schemes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));