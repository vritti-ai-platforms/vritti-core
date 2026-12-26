ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_key_fields_chk" CHECK (("party_id" is not null) = ('CUSTOMER' = any("key_fields"::text[]))
        and ("site_id" is not null) = ('SITE' = any("key_fields"::text[]))
        and ("price_list_id" is not null) = ('PRICE_LIST' = any("key_fields"::text[]))
        and ("offering_variant_id" is not null) = ('ITEM' = any("key_fields"::text[]))
        and ("category_id" is not null) = ('CATEGORY' = any("key_fields"::text[]))
        and ("tax_class_id" is not null) = ('ITEM_TAX_CLASS' = any("key_fields"::text[])));