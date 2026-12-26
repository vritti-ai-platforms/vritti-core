CREATE TABLE "commerce"."property_allowed_numbers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"property_id" uuid NOT NULL,
	"number_value" numeric(18,6) NOT NULL,
	"uom_id" uuid,
	"base_number_value" numeric(28,6) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."property_allowed_numbers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD COLUMN "number_value" numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD COLUMN "uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD COLUMN "base_number_value" numeric(28,6);--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD COLUMN "boolean_value" boolean;--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD COLUMN "date_value" date;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD COLUMN "number_value" numeric(18,6);--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD COLUMN "uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD COLUMN "base_number_value" numeric(28,6);--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD COLUMN "boolean_value" boolean;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD COLUMN "date_value" date;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD COLUMN "properties" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."properties" ADD COLUMN "allows_other_values" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."properties" ADD COLUMN "true_label" varchar(100);--> statement-breakpoint
ALTER TABLE "commerce"."properties" ADD COLUMN "false_label" varchar(100);--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_property_values_offering_number_uom" ON "commerce"."offering_property_values" ("offering_id","property_id","number_value","uom_id") WHERE "uom_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_property_values_offering_number" ON "commerce"."offering_property_values" ("offering_id","property_id","number_value") WHERE "number_value" is not null and "uom_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_property_values_offering_boolean" ON "commerce"."offering_property_values" ("offering_id","property_id","boolean_value") WHERE "boolean_value" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_property_values_offering_date" ON "commerce"."offering_property_values" ("offering_id","property_id","date_value") WHERE "date_value" is not null;--> statement-breakpoint
CREATE INDEX "idx_offering_property_values_uom" ON "commerce"."offering_property_values" ("uom_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_variant_property_values_variant_number" ON "commerce"."offering_variant_property_values" ("variant_id","property_id") WHERE "number_value" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_variant_property_values_variant_boolean" ON "commerce"."offering_variant_property_values" ("variant_id","property_id") WHERE "boolean_value" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_offering_variant_property_values_variant_date" ON "commerce"."offering_variant_property_values" ("variant_id","property_id") WHERE "date_value" is not null;--> statement-breakpoint
CREATE INDEX "idx_offering_variant_property_values_uom" ON "commerce"."offering_variant_property_values" ("uom_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variants_properties" ON "commerce"."offering_variants" USING gin ("properties" jsonb_path_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "uq_property_allowed_numbers_number_uom" ON "commerce"."property_allowed_numbers" ("property_id","number_value","uom_id") WHERE "uom_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_property_allowed_numbers_number" ON "commerce"."property_allowed_numbers" ("property_id","number_value") WHERE "uom_id" is null;--> statement-breakpoint
CREATE INDEX "idx_property_allowed_numbers_property" ON "commerce"."property_allowed_numbers" ("property_id","base_number_value");--> statement-breakpoint
CREATE INDEX "idx_property_allowed_numbers_uom" ON "commerce"."property_allowed_numbers" ("uom_id");--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD CONSTRAINT "offering_property_values_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD CONSTRAINT "offering_variant_property_values_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."property_allowed_numbers" ADD CONSTRAINT "property_allowed_numbers_property_id_properties_id_fkey" FOREIGN KEY ("property_id") REFERENCES "commerce"."properties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."property_allowed_numbers" ADD CONSTRAINT "property_allowed_numbers_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" ADD CONSTRAINT "offering_property_values_number_chk" CHECK (("number_value" is null) = ("base_number_value" is null) and ("uom_id" is null or "number_value" is not null));--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" ADD CONSTRAINT "offering_variant_property_values_number_chk" CHECK (("number_value" is null) = ("base_number_value" is null) and ("uom_id" is null or "number_value" is not null));--> statement-breakpoint
ALTER TABLE "commerce"."properties" ADD CONSTRAINT "properties_allows_other_values_chk" CHECK ("allows_other_values" or "type" = 'NUMBER');--> statement-breakpoint
ALTER TABLE "commerce"."offering_property_values" DROP CONSTRAINT "offering_property_values_kind_chk", ADD CONSTRAINT "offering_property_values_kind_chk" CHECK (num_nonnulls("value_id", "text_value", "number_value", "boolean_value", "date_value") = 1);--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_property_values" DROP CONSTRAINT "offering_variant_property_values_kind_chk", ADD CONSTRAINT "offering_variant_property_values_kind_chk" CHECK (num_nonnulls("value_id", "text_value", "number_value", "boolean_value", "date_value") = 1);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."property_allowed_numbers" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));