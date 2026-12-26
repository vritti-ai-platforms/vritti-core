ALTER TYPE "commerce"."price_calculation" ADD VALUE 'PERCENT_INCLUDED';--> statement-breakpoint
ALTER TYPE "commerce"."price_element_kind" ADD VALUE 'TAX';--> statement-breakpoint
ALTER TYPE "commerce"."price_key_field" ADD VALUE 'ITEM_TAX_CLASS';--> statement-breakpoint
ALTER TYPE "commerce"."price_key_field" ADD VALUE 'DEPARTURE_COUNTRY';--> statement-breakpoint
ALTER TYPE "commerce"."price_key_field" ADD VALUE 'DEPARTURE_REGION';--> statement-breakpoint
ALTER TYPE "commerce"."price_key_field" ADD VALUE 'DESTINATION_COUNTRY';--> statement-breakpoint
ALTER TYPE "commerce"."price_key_field" ADD VALUE 'DESTINATION_REGION';--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "tax_class_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "departure_country_code" varchar(2);--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "departure_region" varchar(100);--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "destination_country_code" varchar(2);--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "destination_region" varchar(100);--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_tax_class" ON "commerce"."catalog_price_records" ("tax_class_id");--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("tax_class_id") REFERENCES "commerce"."tax_classes"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" ADD CONSTRAINT "price_elements_included_tax_chk" CHECK ("calculation"::text <> 'PERCENT_INCLUDED' or "kind"::text = 'TAX');--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" DROP CONSTRAINT "catalog_price_records_key_fields_chk", ADD CONSTRAINT "catalog_price_records_key_fields_chk" CHECK (("party_id" is not null) = ('CUSTOMER' = any("key_fields"))
        and ("site_id" is not null) = ('SITE' = any("key_fields"))
        and ("price_list_id" is not null) = ('PRICE_LIST' = any("key_fields"))
        and ("offering_variant_id" is not null) = ('ITEM' = any("key_fields"))
        and ("category_id" is not null) = ('CATEGORY' = any("key_fields"))
        and ("tax_class_id" is not null) = ('ITEM_TAX_CLASS' = any("key_fields"::text[]))
        and ("departure_country_code" is not null) = ('DEPARTURE_COUNTRY' = any("key_fields"::text[]))
        and ("departure_region" is not null) = ('DEPARTURE_REGION' = any("key_fields"::text[]))
        and ("destination_country_code" is not null) = ('DESTINATION_COUNTRY' = any("key_fields"::text[]))
        and ("destination_region" is not null) = ('DESTINATION_REGION' = any("key_fields"::text[])));