-- Every order line placed so far gets its components from its variant's bill of materials as it stands now, so
-- allocation and packing stop reading the variant's live bill. A line whose variant needs a bill (anything but SERVICE)
-- and has none cannot be copied: the migration stops and names how many there are instead of guessing
DO $$
DECLARE
  missing_lines integer;
  missing_variants integer;
  missing_orders integer;
  sample_codes text;
BEGIN
  SELECT count(*), count(DISTINCT oi.offering_variant_id), count(DISTINCT oi.order_id),
    string_agg(DISTINCT ov.code, ', ')
  INTO missing_lines, missing_variants, missing_orders, sample_codes
  FROM commerce.order_items oi
  JOIN commerce.offering_variants ov ON ov.id = oi.offering_variant_id
  WHERE ov.fulfilment_type <> 'SERVICE'
    AND NOT EXISTS (SELECT 1 FROM commerce.offering_bom b WHERE b.variant_id = oi.offering_variant_id);
  IF missing_lines > 0 THEN
    RAISE EXCEPTION '% order lines on % orders name % variants that need a bill of materials and have none (%); give those variants their components, then run this migration again',
      missing_lines, missing_orders, missing_variants, sample_codes;
  END IF;
END
$$;
--> statement-breakpoint
INSERT INTO commerce.order_item_components (
  organization_id, order_item_id, inventory_item_id, uom_id, quantity, inventory_item_name, inventory_item_sku,
  sort_order
)
SELECT oi.organization_id, oi.id, b.inventory_item_id, b.uom_id, b.quantity, ii.name, ii.sku, b.sort_order
FROM commerce.order_items oi
JOIN commerce.offering_bom b ON b.variant_id = oi.offering_variant_id
JOIN commerce.inventory_items ii ON ii.id = b.inventory_item_id
ON CONFLICT (order_item_id, inventory_item_id, uom_id) DO NOTHING;
