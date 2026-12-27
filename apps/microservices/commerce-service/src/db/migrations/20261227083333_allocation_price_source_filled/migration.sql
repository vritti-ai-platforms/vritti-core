-- Where each priced allocation's price came from, from what it already records: entered by hand, copied from a
-- quotation line, or else taken from the supplier's price list (no last-order prices existed before this)
UPDATE commerce.purchase_item_allocations
SET price_source = CASE
  WHEN is_manual_price THEN 'MANUAL'
  WHEN supplier_quotation_item_id IS NOT NULL THEN 'QUOTATION'
  ELSE 'PRICE_LIST'
END::commerce.line_price_source
WHERE unit_price IS NOT NULL;
