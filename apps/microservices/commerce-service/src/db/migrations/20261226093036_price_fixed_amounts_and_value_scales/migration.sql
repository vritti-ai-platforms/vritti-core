ALTER TYPE "commerce"."price_calculation" ADD VALUE 'FIXED_AMOUNT';--> statement-breakpoint
ALTER TYPE "commerce"."price_scale_basis" ADD VALUE 'VALUE';--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" DROP CONSTRAINT "price_elements_price_per_unit_chk";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" ADD COLUMN "scale_value" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" ALTER COLUMN "scale_quantity" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" ADD CONSTRAINT "uq_catalog_price_record_scales_value" UNIQUE("price_record_id","scale_value");--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" ADD CONSTRAINT "catalog_price_record_scales_level_chk" CHECK (("scale_quantity" is null) <> ("scale_value" is null));--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" ADD CONSTRAINT "catalog_price_record_scales_scale_value_chk" CHECK ("scale_value" is null or "scale_value" > 0);--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ADD CONSTRAINT "price_elements_source_calculation_chk" CHECK ("source" = 'RECORD' or "calculation" = 'AMOUNT_PER_UNIT');--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" DROP CONSTRAINT "catalog_price_record_scales_quantity_chk", ADD CONSTRAINT "catalog_price_record_scales_quantity_chk" CHECK ("scale_quantity" is null or "scale_quantity" > 0);--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" DROP CONSTRAINT "catalog_price_records_unit_chk", ADD CONSTRAINT "catalog_price_records_unit_chk" CHECK ("amount" is not null or "uom_id" is null);