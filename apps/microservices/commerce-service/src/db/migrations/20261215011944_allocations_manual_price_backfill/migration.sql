-- Allocations made before the system tracked who set their price count as priced by hand, so a change of an item's
-- default order date never re-prices one of them
UPDATE commerce.purchase_item_allocations
SET is_manual_price = true;
