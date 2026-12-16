-- Custom SQL migration file, put your code below! --
UPDATE "commerce"."party_addresses" SET "address" = jsonb_strip_nulls(jsonb_build_object(
  'countryCode', "country_code",
  'line1', "line1",
  'line2', nullif(btrim("line2"), ''),
  'city', nullif(btrim("city"), ''),
  'region', nullif(btrim("region"), ''),
  'postalCode', nullif(btrim("postal_code"), '')
));
