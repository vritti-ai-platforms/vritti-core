-- An item a site holds stock of starts at the value of that stock over its quantity; an item with no stock stays
-- unvalued until its first receipt or a price set by hand
WITH valued AS (
  SELECT
    item_sites.id AS inventory_item_site_id,
    item_sites.organization_id,
    item_sites.legal_entity_id,
    item_sites.site_id,
    sum(quants.quantity) AS on_hand,
    sum(quants.quant_value) AS stock_value,
    round(sum(quants.quant_value) / sum(quants.quantity))::bigint AS valuation_price
  FROM commerce.inventory_item_sites item_sites
  JOIN commerce.inventory_item_quants quants
    ON quants.inventory_item_id = item_sites.inventory_item_id
    AND quants.site_id = item_sites.site_id
    AND quants.quantity > 0
  JOIN commerce.locations locations
    ON locations.id = quants.location_id
    AND locations.location_role <> 'TRANSIT'
  WHERE item_sites.valuation_price IS NULL
  GROUP BY item_sites.id
  HAVING round(sum(quants.quant_value) / sum(quants.quantity)) > 0
),
priced AS (
  UPDATE commerce.inventory_item_sites item_sites
  SET valuation_price = valued.valuation_price
  FROM valued
  WHERE item_sites.id = valued.inventory_item_site_id
  RETURNING item_sites.id
)
INSERT INTO commerce.inventory_item_site_valuation_changes (
  organization_id, legal_entity_id, site_id, inventory_item_site_id, kind, on_hand_before, quantity, value, price_after
)
SELECT
  valued.organization_id,
  valued.legal_entity_id,
  valued.site_id,
  valued.inventory_item_site_id,
  'MIGRATION',
  0,
  valued.on_hand,
  valued.stock_value,
  valued.valuation_price
FROM valued
JOIN priced ON priced.id = valued.inventory_item_site_id;
