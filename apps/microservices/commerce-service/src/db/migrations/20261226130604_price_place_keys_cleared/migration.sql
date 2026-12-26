-- Tax by where a line ships from and to now comes from the tax rules, so a price record or a search step keyed by a
-- departure or destination country or region has nothing left to match and is removed
DELETE FROM "commerce"."catalog_price_records"
WHERE "key_fields"::text[] && ARRAY['DEPARTURE_COUNTRY', 'DEPARTURE_REGION', 'DESTINATION_COUNTRY', 'DESTINATION_REGION'];--> statement-breakpoint

DELETE FROM "commerce"."price_search_sequence_steps"
WHERE "key_fields"::text[] && ARRAY['DEPARTURE_COUNTRY', 'DEPARTURE_REGION', 'DESTINATION_COUNTRY', 'DESTINATION_REGION'];
