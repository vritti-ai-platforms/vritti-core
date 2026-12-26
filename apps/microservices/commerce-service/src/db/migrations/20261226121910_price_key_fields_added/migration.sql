CREATE TYPE "commerce"."price_key_field" AS ENUM('CUSTOMER', 'SITE', 'PRICE_LIST', 'ITEM', 'CATEGORY');--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "key_fields" "commerce"."price_key_field"[];--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ADD COLUMN "key_fields" "commerce"."price_key_field"[];--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ADD COLUMN "is_exclusive" boolean DEFAULT true NOT NULL;