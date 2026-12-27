-- What each site's stock of an item is worth starts as the stock it holds at the price it is valued at; an item the
-- site has never valued, or holds none of, stays at nothing
WITH held AS (
  SELECT
    item_sites.id AS inventory_item_site_id,
    sum(quants.quantity) AS on_hand
  FROM commerce.inventory_item_sites item_sites
  JOIN commerce.inventory_item_quants quants
    ON quants.inventory_item_id = item_sites.inventory_item_id
    AND quants.site_id = item_sites.site_id
    AND quants.quantity > 0
  JOIN commerce.locations locations
    ON locations.id = quants.location_id
    AND locations.location_role <> 'TRANSIT'
  WHERE item_sites.valuation_price IS NOT NULL
  GROUP BY item_sites.id
)
UPDATE commerce.inventory_item_sites item_sites
SET stock_value = round(held.on_hand * item_sites.valuation_price)::bigint
FROM held
WHERE item_sites.id = held.inventory_item_site_id;
