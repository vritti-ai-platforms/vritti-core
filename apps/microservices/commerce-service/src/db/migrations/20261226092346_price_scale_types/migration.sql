CREATE TYPE "commerce"."price_scale_type" AS ENUM('FROM', 'TO', 'GRADUATED');--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" RENAME COLUMN "from_quantity" TO "scale_quantity";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "scale_type" "commerce"."price_scale_type";--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ADD COLUMN "scale_type" "commerce"."price_scale_type";--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ADD CONSTRAINT "price_elements_scale_type_chk" CHECK ("scale_type" is null or "scale_basis" <> 'NONE');--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_record_scales" DROP CONSTRAINT "catalog_price_record_scales_quantity_chk", ADD CONSTRAINT "catalog_price_record_scales_quantity_chk" CHECK ("scale_quantity" > 0);