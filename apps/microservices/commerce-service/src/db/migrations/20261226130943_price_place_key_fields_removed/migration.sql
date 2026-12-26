ALTER TABLE "commerce"."catalog_price_records" ALTER COLUMN "key_fields" SET DATA TYPE text[];--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ALTER COLUMN "key_fields" SET DATA TYPE text[];--> statement-breakpoint
DROP TYPE "commerce"."price_key_field";--> statement-breakpoint
CREATE TYPE "commerce"."price_key_field" AS ENUM('CUSTOMER', 'SITE', 'PRICE_LIST', 'ITEM', 'CATEGORY', 'ITEM_TAX_CLASS');--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ALTER COLUMN "key_fields" SET DATA TYPE "commerce"."price_key_field"[] USING "key_fields"::"commerce"."price_key_field"[];--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ALTER COLUMN "key_fields" SET DATA TYPE "commerce"."price_key_field"[] USING "key_fields"::"commerce"."price_key_field"[];