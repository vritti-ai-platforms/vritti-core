-- A reorder point now always keeps a safety stock, 0 for no buffer: rows saved without one take 0, so the check
-- constraint that follows validates
UPDATE commerce.inventory_item_sites
SET safety_stock = 0
WHERE replenishment = 'REORDER_POINT' AND safety_stock IS NULL;
