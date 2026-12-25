DROP POLICY "org_isolation" ON "commerce"."attribute_template_values";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."attribute_template_values";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."attribute_template_values";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."attribute_template_values";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."attribute_template_values";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "reach_read_so" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "reach_read_po" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."attribute_templates";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."dimension_template_values";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."dimension_template_values";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."dimension_template_values";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."dimension_template_values";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."dimension_template_values";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "reach_read_so" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "reach_read_po" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."dimension_templates";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."offering_attribute_values";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."offering_attributes";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."offering_dimension_values";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."offering_dimensions";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."offering_variant_attribute_values";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."offering_variant_values";--> statement-breakpoint
ALTER TABLE "commerce"."attribute_template_values" DROP CONSTRAINT "attribute_template_values_2Xa35izpHiaU_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."dimension_template_values" DROP CONSTRAINT "dimension_template_values_d22FK07Iumx2_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."offering_attribute_values" DROP CONSTRAINT "offering_attribute_values_kCFzWyvjWtb6_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."offering_dimension_values" DROP CONSTRAINT "offering_dimension_values_oa1uhT1oZcsq_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_attribute_values" DROP CONSTRAINT "offering_variant_attribute_values_4nl8mxHLau68_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_attribute_values" DROP CONSTRAINT "offering_variant_attribute_values_d1iHPWC2oXoV_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_values" DROP CONSTRAINT "offering_variant_values_B8XGfRHQTL2B_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_values" DROP CONSTRAINT "offering_variant_values_LAgGv6q1Xfy4_fkey";--> statement-breakpoint
DROP TABLE "commerce"."attribute_template_values";--> statement-breakpoint
DROP TABLE "commerce"."attribute_templates";--> statement-breakpoint
DROP TABLE "commerce"."dimension_template_values";--> statement-breakpoint
DROP TABLE "commerce"."dimension_templates";--> statement-breakpoint
DROP TABLE "commerce"."offering_attribute_values";--> statement-breakpoint
DROP TABLE "commerce"."offering_attributes";--> statement-breakpoint
DROP TABLE "commerce"."offering_dimension_values";--> statement-breakpoint
DROP TABLE "commerce"."offering_dimensions";--> statement-breakpoint
DROP TABLE "commerce"."offering_variant_attribute_values";--> statement-breakpoint
DROP TABLE "commerce"."offering_variant_values";