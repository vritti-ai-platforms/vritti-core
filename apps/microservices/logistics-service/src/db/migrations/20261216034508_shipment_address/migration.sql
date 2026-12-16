-- A shipment's addresses take the address standard's shape: the name and phone beside an address whose parts carry
-- its names (state → region, country → countryCode), the text kept as booked
UPDATE "logistics"."shipments"
SET "pickup_address" = jsonb_build_object(
  'name', "pickup_address"->'name',
  'phone', "pickup_address"->'phone',
  'address', jsonb_strip_nulls(jsonb_build_object(
    'countryCode', upper("pickup_address"->>'country'),
    'line1', "pickup_address"->>'line1',
    'line2', nullif(btrim("pickup_address"->>'line2'), ''),
    'city', "pickup_address"->>'city',
    'region', "pickup_address"->>'state',
    'postalCode', "pickup_address"->>'postalCode'
  ))
)
WHERE NOT "pickup_address" ? 'address';
--> statement-breakpoint
UPDATE "logistics"."shipments"
SET "delivery_address" = jsonb_build_object(
  'name', "delivery_address"->'name',
  'phone', "delivery_address"->'phone',
  'address', jsonb_strip_nulls(jsonb_build_object(
    'countryCode', upper("delivery_address"->>'country'),
    'line1', "delivery_address"->>'line1',
    'line2', nullif(btrim("delivery_address"->>'line2'), ''),
    'city', "delivery_address"->>'city',
    'region', "delivery_address"->>'state',
    'postalCode', "delivery_address"->>'postalCode'
  ))
)
WHERE NOT "delivery_address" ? 'address';
--> statement-breakpoint
UPDATE "logistics"."shipments"
SET "return_address" = jsonb_build_object(
  'name', "return_address"->'name',
  'phone', "return_address"->'phone',
  'address', jsonb_strip_nulls(jsonb_build_object(
    'countryCode', upper("return_address"->>'country'),
    'line1', "return_address"->>'line1',
    'line2', nullif(btrim("return_address"->>'line2'), ''),
    'city', "return_address"->>'city',
    'region', "return_address"->>'state',
    'postalCode', "return_address"->>'postalCode'
  ))
)
WHERE NOT "return_address" ? 'address';
