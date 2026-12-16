-- A site's address moves out of its metadata into the address column, each part under the address standard's name
-- (address → line1, state → region, pincode / postalCode → postalCode, country → countryCode), its text kept as typed;
-- a site whose metadata lacks the street or the country keeps no address. Its metadata keeps only the phone and position.
UPDATE "core"."sites"
SET "address" = jsonb_strip_nulls(jsonb_build_object(
  'countryCode', upper(btrim("metadata"->>'country')),
  'line1', btrim("metadata"->>'address'),
  'city', nullif(btrim("metadata"->>'city'), ''),
  'region', nullif(btrim("metadata"->>'state'), ''),
  'postalCode', nullif(btrim(coalesce("metadata"->>'postalCode', "metadata"->>'pincode')), '')
))
WHERE nullif(btrim("metadata"->>'address'), '') IS NOT NULL
  AND nullif(btrim("metadata"->>'country'), '') IS NOT NULL;
--> statement-breakpoint
UPDATE "core"."sites"
SET "metadata" = nullif("metadata" - array['address', 'city', 'state', 'postalCode', 'pincode', 'country'], '{}'::jsonb)
WHERE "metadata" ?| array['address', 'city', 'state', 'postalCode', 'pincode', 'country'];
