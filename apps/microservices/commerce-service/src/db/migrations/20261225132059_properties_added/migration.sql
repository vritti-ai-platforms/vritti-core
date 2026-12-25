CREATE TYPE "commerce"."property_type" AS ENUM('TEXT', 'NUMBER', 'BOOLEAN', 'DATE', 'VALUE_LIST');--> statement-breakpoint
ALTER TYPE "commerce"."activity_subject_type" ADD VALUE 'PROPERTY';--> statement-breakpoint
CREATE TABLE "commerce"."category_properties" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"category_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_category_properties_category_property" UNIQUE("category_id","property_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."category_properties" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_properties" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"offering_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"is_variant" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_properties_offering_property" UNIQUE("offering_id","property_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_properties" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_property_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"offering_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"value_id" uuid,
	"text_value" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_property_values_offering_value" UNIQUE("offering_id","value_id"),
	CONSTRAINT "offering_property_values_kind_chk" CHECK (num_nonnulls("value_id", "text_value") = 1)
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_variant_property_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"variant_id" uuid NOT NULL,
	"property_id" uuid NOT NULL,
	"value_id" uuid,
	"text_value" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_variant_property_values_variant_value" UNIQUE("variant_id","value_id"),
	CONSTRAINT "offering_variant_property_values_kind_chk" CHECK (num_nonnulls("value_id", "text_value") = 1)
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."properties" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar(500),
	"type" "commerce"."property_type" NOT NULL,
	"uom_dimension_id" uuid,
	"decimal_places" smallint,
	"is_multi_valued" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_properties_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_properties_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "properties_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "properties_unit_group_chk" CHECK ("uom_dimension_id" is null or "type" = 'NUMBER'),
	CONSTRAINT "properties_decimal_places_chk" CHECK (("type" = 'NUMBER') = ("decimal_places" is not null) and ("decimal_places" is null or "decimal_places" between 0 and 6)),
	CONSTRAINT "properties_multi_valued_chk" CHECK (not "is_multi_valued" or "type" = 'VALUE_LIST')
);
--> statement-breakpoint
ALTER TABLE "commerce"."properties" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."property_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"property_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"value" varchar(100) NOT NULL,
	"number_value" numeric(18,6),
	"uom_id" uuid,
	"base_number_value" numeric(28,6),
	"boolean_value" boolean,
	"date_value" date,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_property_values_property_code" UNIQUE("property_id","code"),
	CONSTRAINT "uq_property_values_property_value" UNIQUE("property_id","value"),
	CONSTRAINT "property_values_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "property_values_kind_chk" CHECK (num_nonnulls("number_value", "boolean_value", "date_value") <= 1),
	CONSTRAINT "property_values_number_chk" CHECK (("number_value" is null) = ("base_number_value" is null) and ("uom_id" is null or "number_value" is not null))
);
--> statement-breakpoint
ALTER TABLE "commerce"."property_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_category_properties_category" ON "commerce"."category_properties" ("category_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_category_properties_property" ON "commerce"."category_properties" ("property_id");--> statement-breakpoint
CREATE INDEX "idx_offering_properties_offering" ON "commerce"."offering_properties" ("offering_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_offering_properties_property" ON "commerce"."offering_properties" ("property_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_property_values_offering_text" ON "commerce"."offering_property_values" ("offering_id","property_id") WHERE "text_value" is not null;--> statement-breakpoint
CREATE INDEX "idx_offering_property_values_offering" ON "commerce"."offering_property_values" ("offering_id","property_id");--> statement-breakpoint
CREATE INDEX "idx_offering_property_values_property" ON "commerce"."offering_property_values" ("property_id");--> statement-breakpoint
CREATE INDEX "idx_offering_property_values_value" ON "commerce"."offering_property_values" ("value_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_variant_property_values_variant_text" ON "commerce"."offering_variant_property_values" ("variant_id","property_id") WHERE "text_value" is not null;--> statement-breakpoint
CREATE INDEX "idx_offering_variant_property_values_variant" ON "commerce"."offering_variant_property_values" ("variant_id","property_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variant_property_values_property" ON "commerce"."offering_variant_property_values" ("property_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variant_property_values_value" ON "commerce"."offering_variant_property_values" ("value_id");--> statement-breakpoint
CREATE INDEX "idx_properties_org" ON "commerce"."properties" ("organization_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_properties_uom_dimension" ON "commerce"."properties" ("uom_dimension_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_property_values_property_number_uom" ON "commerce"."property_values" ("property_id","number_value","uom_id") WHERE "uom_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_property_values_property_number" ON "commerce"."property_values" ("property_id","number_value") WHERE "number_value" is not null and "uom_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_property_values_property_boolean" ON "commerce"."property_values" ("property_id","boolean_value") WHERE "boolean_value" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_property_values_property_date" ON "commerce"."property_values" ("property_id","date_value") WHERE "date_value" is not null;--> statement-breakpoint
CREATE INDEX "idx_property_values_property" ON "commerce"."property_values" ("property_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_property_values_base_number" ON "commerce"."property_values" ("property_id","base_number_value");--> statement-breakpoint
CREATE INDEX "idx_property_values_uom" ON "commerce"."property_values" ("uom_id");--> statement-breakpoint
ALTER TABLE "commerce"."category_properties" ADD CONSTRAINT "category_properties_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "commerce"."categories"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."category_properties" ADD CONSTRAINT "category_properties_property_id_properties_id_fkey" FOREIGN KEY ("property_id") REFERENCES "commerce"."properties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_properties" ADD CONSTRAINT "offering_properties_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_properties" ADD CONSTRAINT "offering_properties_property_id_properties_id_fkey" FOREIGN KEY ("property_id") REFERENCES "commerce"."properties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD CONSTRAINT "offering_property_values_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD CONSTRAINT "offering_property_values_property_id_properties_id_fkey" FOREIGN KEY ("property_id") REFERENCES "commerce"."properties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD CONSTRAINT "offering_property_values_value_id_property_values_id_fkey" FOREIGN KEY ("value_id") REFERENCES "commerce"."property_values"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD CONSTRAINT "offering_variant_property_values_VQ3NQb3P7a0X_fkey" FOREIGN KEY ("variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD CONSTRAINT "offering_variant_property_values_property_id_properties_id_fkey" FOREIGN KEY ("property_id") REFERENCES "commerce"."properties"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD CONSTRAINT "offering_variant_property_values_7O5iydY6uCpy_fkey" FOREIGN KEY ("value_id") REFERENCES "commerce"."property_values"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."properties" ADD CONSTRAINT "properties_uom_dimension_id_uom_dimensions_id_fkey" FOREIGN KEY ("uom_dimension_id") REFERENCES "commerce"."uom_dimensions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."property_values" ADD CONSTRAINT "property_values_property_id_properties_id_fkey" FOREIGN KEY ("property_id") REFERENCES "commerce"."properties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."property_values" ADD CONSTRAINT "property_values_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."category_properties" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_properties" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_property_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_variant_property_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."properties" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."property_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."activities" TO public WITH CHECK (case activities.subject_type::text when 'PURCHASE' then exists (select 1 from commerce.purchases o where o.id = activities.subject_id and coalesce(((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null and o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
      and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]))) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and o.purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false) and activities.legal_entity_id is null and activities.site_id is not distinct from o.site_id and activities.purchasing_organization_id is not distinct from o.purchasing_organization_id) when 'UOM' then exists (select 1 from commerce.uom o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) when 'UOM_DIMENSION' then exists (select 1 from commerce.uom_dimensions o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) when 'PROPERTY' then exists (select 1 from commerce.properties o where o.id = activities.subject_id and true and activities.legal_entity_id is null and activities.site_id is null and activities.purchasing_organization_id is null) else false end);