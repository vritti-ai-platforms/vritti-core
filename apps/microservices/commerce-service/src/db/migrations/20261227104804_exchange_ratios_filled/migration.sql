-- Carries every stored rate over as two whole numbers: a rate kept to six decimals is that many millionths, reduced
-- to its smallest terms (83.250000 becomes 4 : 333)
UPDATE "commerce"."purchase_orders"
SET "exchange_ratio" = jsonb_build_object(
  'fromUnits', 1000000 / gcd(("exchange_rate" * 1000000)::bigint, 1000000),
  'toUnits', ("exchange_rate" * 1000000)::bigint / gcd(("exchange_rate" * 1000000)::bigint, 1000000)
);--> statement-breakpoint
UPDATE "commerce"."purchase_orders"
SET "conversion_ratios" = (
  SELECT coalesce(
    jsonb_object_agg(
      rate.key,
      jsonb_build_object(
        'fromUnits', 1000000 / gcd((rate.value::numeric * 1000000)::bigint, 1000000),
        'toUnits', (rate.value::numeric * 1000000)::bigint / gcd((rate.value::numeric * 1000000)::bigint, 1000000)
      )
    ),
    '{}'::jsonb
  )
  FROM jsonb_each_text("conversion_rates") AS rate
);--> statement-breakpoint
UPDATE "commerce"."supplier_billing"
SET "exchange_ratio" = jsonb_build_object(
  'fromUnits', 1000000 / gcd(("exchange_rate" * 1000000)::bigint, 1000000),
  'toUnits', ("exchange_rate" * 1000000)::bigint / gcd(("exchange_rate" * 1000000)::bigint, 1000000)
);
