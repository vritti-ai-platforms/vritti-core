-- Custom SQL migration file, put your code below! --
UPDATE "commerce"."orders" SET "shipment_address" = jsonb_strip_nulls(jsonb_build_object(
  'countryCode', "shipment_address"->>'country',
  'line1', "shipment_address"->>'line1',
  'line2', nullif(btrim("shipment_address"->>'line2'), ''),
  'city', nullif(btrim("shipment_address"->>'city'), ''),
  'region', nullif(btrim("shipment_address"->>'state'), ''),
  'postalCode', nullif(btrim("shipment_address"->>'postalCode'), '')
)) WHERE "shipment_address" ? 'country';
