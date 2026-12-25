DROP POLICY "reach_read" ON "commerce"."offering_attribute_values";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_attribute_values";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_attribute_values";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_attribute_values";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offering_attributes";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_attributes";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_attributes";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_attributes";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offering_dimension_values";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_dimension_values";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_dimension_values";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_dimension_values";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offering_dimensions";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_dimensions";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_dimensions";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_dimensions";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offering_bom";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_bom";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_bom";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_bom";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offering_variant_attribute_values";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_variant_attribute_values";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_variant_attribute_values";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_variant_attribute_values";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offering_variant_values";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_variant_values";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_variant_values";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_variant_values";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offering_variants";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offering_variants";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offering_variants";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offering_variants";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."offerings";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."offerings";--> statement-breakpoint
DROP POLICY "reach_read_so" ON "commerce"."offerings";--> statement-breakpoint
DROP POLICY "reach_read_po" ON "commerce"."offerings";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."offerings";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."offerings";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."offerings";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."offerings";--> statement-breakpoint
ALTER TABLE "commerce"."offerings" DROP CONSTRAINT "uq_offerings_owner_name";--> statement-breakpoint
ALTER TABLE "commerce"."offerings" DROP CONSTRAINT "offerings_owner_chk";--> statement-breakpoint
DROP INDEX "commerce"."idx_offerings_org";--> statement-breakpoint
DROP INDEX "commerce"."idx_offerings_le";--> statement-breakpoint
DROP INDEX "commerce"."idx_offerings_site";--> statement-breakpoint
ALTER TABLE "commerce"."offerings" DROP COLUMN "legal_entity_id";--> statement-breakpoint
ALTER TABLE "commerce"."offerings" DROP COLUMN "site_id";--> statement-breakpoint
ALTER TABLE "commerce"."offerings" ADD CONSTRAINT "uq_offerings_org_name" UNIQUE("organization_id","name");