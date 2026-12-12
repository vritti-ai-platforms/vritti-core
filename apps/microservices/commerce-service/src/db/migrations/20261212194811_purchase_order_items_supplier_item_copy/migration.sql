-- Existing purchase order lines keep their supplier's current code and name for the item in the ordered unit, as new
-- lines do when they are ordered
UPDATE commerce.purchase_order_items poi
SET supplier_item_code = si.supplier_item_code,
    supplier_item_name = si.supplier_item_name
FROM commerce.purchase_orders po
JOIN commerce.supplier_items si ON si.supplier_id = po.supplier_id
WHERE po.id = poi.purchase_order_id
  AND si.inventory_item_id = poi.inventory_item_id
  AND si.uom_id = poi.uom_id;
