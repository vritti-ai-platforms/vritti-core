ALTER TABLE "commerce"."uom_measures" DROP CONSTRAINT "uq_uom_dimensions_org_code";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" DROP CONSTRAINT "uom_dimensions_code_chk";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" DROP CONSTRAINT "uom_dimensions_measure_chk";--> statement-breakpoint
DROP INDEX "commerce"."idx_uom_dimensions_org";--> statement-breakpoint
DROP INDEX "commerce"."uq_uom_dimensions_org_measure";--> statement-breakpoint
ALTER TABLE "commerce"."uom" DROP COLUMN "allow_decimal";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" DROP COLUMN "code";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" DROP COLUMN "description";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" DROP COLUMN "is_physical";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" DROP COLUMN "measure";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" DROP COLUMN "measure_base_size";--> statement-breakpoint
ALTER TABLE "commerce"."uom_measures" ADD CONSTRAINT "uq_uom_measures_org_name" UNIQUE("organization_id","name");--> statement-breakpoint
DROP TYPE "commerce"."uom_measure";