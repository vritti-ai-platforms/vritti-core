ALTER TABLE "commerce"."property_values" DROP CONSTRAINT "property_values_uom_id_uom_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."property_values" DROP CONSTRAINT "property_values_kind_chk";--> statement-breakpoint
ALTER TABLE "commerce"."property_values" DROP CONSTRAINT "property_values_number_chk";--> statement-breakpoint
DROP INDEX "commerce"."uq_property_values_property_number_uom";--> statement-breakpoint
DROP INDEX "commerce"."uq_property_values_property_number";--> statement-breakpoint
DROP INDEX "commerce"."uq_property_values_property_boolean";--> statement-breakpoint
DROP INDEX "commerce"."uq_property_values_property_date";--> statement-breakpoint
DROP INDEX "commerce"."idx_property_values_base_number";--> statement-breakpoint
DROP INDEX "commerce"."idx_property_values_uom";--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" DROP COLUMN "dimensions";--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" DROP COLUMN "attributes";--> statement-breakpoint
ALTER TABLE "commerce"."property_values" DROP COLUMN "number_value";--> statement-breakpoint
ALTER TABLE "commerce"."property_values" DROP COLUMN "uom_id";--> statement-breakpoint
ALTER TABLE "commerce"."property_values" DROP COLUMN "base_number_value";--> statement-breakpoint
ALTER TABLE "commerce"."property_values" DROP COLUMN "boolean_value";--> statement-breakpoint
ALTER TABLE "commerce"."property_values" DROP COLUMN "date_value";--> statement-breakpoint
ALTER TABLE "commerce"."properties" ADD CONSTRAINT "properties_boolean_labels_chk" CHECK (("type" = 'BOOLEAN') = ("true_label" is not null) and ("true_label" is null) = ("false_label" is null));