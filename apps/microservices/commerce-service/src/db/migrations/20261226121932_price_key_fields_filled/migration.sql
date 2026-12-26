-- A search step's key is what its old who and what named: a customer, a site or a price list, and an item or a category;
-- "everyone" and "everything" name nothing
UPDATE "commerce"."price_search_sequence_steps"
SET "key_fields" = (
  (CASE "who"
    WHEN 'CUSTOMER' THEN ARRAY['CUSTOMER']
    WHEN 'SITE' THEN ARRAY['SITE']
    WHEN 'PRICE_LIST' THEN ARRAY['PRICE_LIST']
    ELSE ARRAY[]::text[]
  END)
  ||
  (CASE "what"
    WHEN 'ITEM' THEN ARRAY['ITEM']
    WHEN 'CATEGORY' THEN ARRAY['CATEGORY']
    ELSE ARRAY[]::text[]
  END)
)::"commerce"."price_key_field"[];--> statement-breakpoint

-- A record's key is the key columns it fills, in the fields' own order
UPDATE "commerce"."catalog_price_records"
SET "key_fields" = array_remove(ARRAY[
  CASE WHEN "party_id" IS NOT NULL THEN 'CUSTOMER' END,
  CASE WHEN "site_id" IS NOT NULL THEN 'SITE' END,
  CASE WHEN "price_list_id" IS NOT NULL THEN 'PRICE_LIST' END,
  CASE WHEN "offering_variant_id" IS NOT NULL THEN 'ITEM' END,
  CASE WHEN "category_id" IS NOT NULL THEN 'CATEGORY' END
], NULL)::"commerce"."price_key_field"[];
