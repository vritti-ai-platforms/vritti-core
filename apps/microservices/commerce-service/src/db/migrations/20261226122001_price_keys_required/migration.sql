ALTER TABLE "commerce"."price_search_sequence_steps" DROP CONSTRAINT "uq_price_search_sequence_steps_sequence_key";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" DROP CONSTRAINT "catalog_price_records_who_chk";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" DROP CONSTRAINT "catalog_price_records_what_chk";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ALTER COLUMN "key_fields" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ALTER COLUMN "key_fields" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" ADD CONSTRAINT "uq_price_search_sequence_steps_sequence_fields" UNIQUE("price_search_sequence_id","key_fields");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_key" ON "commerce"."catalog_price_records" ("catalog_id","price_element_id","key_fields");--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_key_fields_chk" CHECK (("party_id" is not null) = ('CUSTOMER' = any("key_fields"))
        and ("site_id" is not null) = ('SITE' = any("key_fields"))
        and ("price_list_id" is not null) = ('PRICE_LIST' = any("key_fields"))
        and ("offering_variant_id" is not null) = ('ITEM' = any("key_fields"))
        and ("category_id" is not null) = ('CATEGORY' = any("key_fields")));