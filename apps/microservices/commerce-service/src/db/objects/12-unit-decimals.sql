-- Where quantities are recorded in a unit with more decimals than the number given, so a unit's decimals are not lowered
-- under figures already kept. A stock quantity counts against its item's stock unit, a document line's against its own.
--
-- Runs as its owner, past row-level security: the unit is the organization's, while the quantities belong to sites and
-- purchasing organizations its workspace does not read. Only the names of the places come back, never the rows.
--
-- Replayed in filename order on every deploy by runMigrationsAndGrants.

CREATE OR REPLACE FUNCTION commerce.unit_quantities_over_decimals(unit_id uuid, places integer)
RETURNS SETOF text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
  WITH items AS (SELECT i.id FROM commerce.inventory_items i WHERE i.uom_id = unit_id),
  recorded (place, quantity) AS (
    SELECT 'stock on hand', q.quantity FROM commerce.inventory_item_quants q JOIN items ON items.id = q.inventory_item_id
    UNION ALL
    SELECT 'stock movements', l.quantity FROM commerce.inventory_item_ledger l JOIN items ON items.id = l.inventory_item_id
    UNION ALL
    SELECT 'stock levels', unnest(ARRAY[s.safety_stock, s.reorder_point, s.max_stock])
      FROM commerce.inventory_item_sites s JOIN items ON items.id = s.inventory_item_id
    UNION ALL
    SELECT 'purchases', p.primary_qty FROM commerce.purchase_items p JOIN items ON items.id = p.inventory_item_id
    UNION ALL
    SELECT 'purchases', unnest(ARRAY[a.primary_uom_qty, a.free_primary_qty])
      FROM commerce.purchase_item_allocations a
      JOIN commerce.purchase_items p ON p.id = a.purchase_item_id
      JOIN items ON items.id = p.inventory_item_id
    UNION ALL
    SELECT 'purchases', unnest(ARRAY[a.uom_qty, a.scheme_buy_qty, a.scheme_free_qty])
      FROM commerce.purchase_item_allocations a WHERE a.uom_id = unit_id
    UNION ALL
    SELECT 'purchase orders', unnest(ARRAY[
        o.primary_uom_qty, o.free_primary_qty, o.received_primary_qty, o.rejected_primary_qty, o.invoiced_primary_qty,
        o.returned_primary_qty, o.cancelled_primary_qty])
      FROM commerce.purchase_order_items o JOIN items ON items.id = o.inventory_item_id
    UNION ALL
    SELECT 'purchase orders', unnest(ARRAY[o.uom_qty, o.scheme_buy_qty, o.scheme_free_qty])
      FROM commerce.purchase_order_items o WHERE o.uom_id = unit_id
    UNION ALL
    SELECT 'purchase orders', s.uom_qty
      FROM commerce.purchase_order_schedule_lines s
      JOIN commerce.purchase_order_items o ON o.id = s.purchase_order_item_id
      WHERE o.uom_id = unit_id
    UNION ALL
    SELECT 'supplier deliveries', d.quantity
      FROM commerce.inbound_delivery_lines d
      JOIN commerce.purchase_order_items o ON o.id = d.purchase_order_item_id
      WHERE o.uom_id = unit_id
    UNION ALL
    SELECT 'goods receipts', unnest(ARRAY[g.received_primary_qty, g.rejected_primary_qty, g.written_off_primary_qty])
      FROM commerce.goods_receipt_items g JOIN items ON items.id = g.inventory_item_id
    UNION ALL
    SELECT 'goods receipts', unnest(ARRAY[g.received_qty, g.rejected_quantity, g.written_off_quantity])
      FROM commerce.goods_receipt_items g WHERE g.uom_id = unit_id
    UNION ALL
    SELECT 'stock adjustments', a.uom_qty FROM commerce.stock_adjustment_lines a WHERE a.uom_id = unit_id
    UNION ALL
    SELECT 'supplier invoices', unnest(ARRAY[b.invoiced_qty, b.free_qty])
      FROM commerce.supplier_billing_lines b WHERE b.uom_id = unit_id
    UNION ALL
    SELECT 'supplier items', unnest(ARRAY[s.min_order_quantity, d.min_order_quantity, d.order_multiple])
      FROM commerce.supplier_items s
      LEFT JOIN commerce.supplier_item_purchasing_data d ON d.supplier_item_id = s.id
      WHERE s.uom_id = unit_id
    UNION ALL
    SELECT 'supplier prices', unnest(ARRAY[p.scheme_buy_qty, p.scheme_free_qty, b.from_qty])
      FROM commerce.supplier_items s
      JOIN commerce.supplier_item_prices p ON p.supplier_item_id = s.id
      LEFT JOIN commerce.supplier_item_price_scales b ON b.price_id = p.id
      WHERE s.uom_id = unit_id
    UNION ALL
    SELECT 'quotations', unnest(ARRAY[q.scheme_buy_qty, q.scheme_free_qty, b.from_qty])
      FROM commerce.supplier_quotation_items q
      LEFT JOIN commerce.supplier_quotation_item_scales b ON b.quotation_item_id = q.id
      WHERE q.uom_id = unit_id
    UNION ALL
    SELECT 'storage limits', t.max_quantity FROM commerce.inventory_item_storage_types t WHERE t.uom_id = unit_id
    UNION ALL
    SELECT 'offerings', b.quantity FROM commerce.offering_bom b WHERE b.uom_id = unit_id
    UNION ALL
    SELECT 'orders', c.quantity FROM commerce.order_item_components c WHERE c.uom_id = unit_id
    UNION ALL
    SELECT 'orders', o.quantity
      FROM commerce.order_items o
      JOIN commerce.offering_variants v ON v.id = o.offering_variant_id
      WHERE v.sales_uom_id = unit_id AND o.purchase_order_item_id IS NULL
    UNION ALL
    SELECT 'packaging', t.quantity
      FROM commerce.packaging_type_items t JOIN items ON items.id = t.inventory_item_id
    UNION ALL
    SELECT 'batches', z.uom_qty FROM commerce.inventory_item_lot_uom_sizes z WHERE z.uom_id = unit_id
    UNION ALL
    SELECT 'batches', z.primary_uom_qty
      FROM commerce.inventory_item_lot_uom_sizes z
      JOIN commerce.inventory_item_lots l ON l.id = z.lot_id
      JOIN items ON items.id = l.inventory_item_id
    UNION ALL
    SELECT 'goods receipts', l.uom_qty FROM commerce.goods_receipt_lots l WHERE l.uom_id = unit_id
    UNION ALL
    SELECT 'goods receipts', l.primary_uom_qty
      FROM commerce.goods_receipt_lots l
      JOIN commerce.goods_receipt_items g ON g.id = l.goods_receipt_item_id
      JOIN items ON items.id = g.inventory_item_id
    UNION ALL
    SELECT 'stock adjustments', l.uom_qty FROM commerce.stock_adjustment_lots l WHERE l.uom_id = unit_id
    UNION ALL
    SELECT 'stock adjustments', l.primary_uom_qty
      FROM commerce.stock_adjustment_lots l
      JOIN commerce.stock_adjustments a ON a.id = l.stock_adjustment_id
      JOIN items ON items.id = a.inventory_item_id
    UNION ALL
    SELECT 'purchase orders', o.content_uom_qty FROM commerce.purchase_order_items o WHERE o.content_uom_id = unit_id
    UNION ALL
    SELECT 'supplier invoices', b.content_qty FROM commerce.supplier_billing_lines b WHERE b.content_uom_id = unit_id
  )
  SELECT DISTINCT recorded.place FROM recorded
  WHERE recorded.quantity IS NOT NULL AND scale(trim_scale(recorded.quantity)) > places
  ORDER BY recorded.place
$$;
