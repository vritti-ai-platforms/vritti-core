-- A variant is now listed once in a catalog: its MRP is the variant's own, no longer the listing's. Where a variant
-- was listed several times, once per MRP, the first listing is kept and the others are removed
DELETE FROM "commerce"."catalog_listings" AS extra
USING "commerce"."catalog_listings" AS kept
WHERE kept."catalog_id" = extra."catalog_id"
  AND kept."offering_variant_id" = extra."offering_variant_id"
  AND kept."id" < extra."id";
