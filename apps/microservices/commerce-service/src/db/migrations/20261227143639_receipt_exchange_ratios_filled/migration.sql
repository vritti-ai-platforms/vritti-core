-- Every posted goods receipt valued its items at their order's rate; each item now keeps that rate
UPDATE "commerce"."goods_receipt_items" AS item
SET "exchange_ratio" = po."exchange_ratio"
FROM "commerce"."goods_receipts" AS receipt,
     "commerce"."purchase_order_items" AS line,
     "commerce"."purchase_orders" AS po
WHERE receipt."id" = item."goods_receipt_id"
  AND receipt."status" = 'POSTED'
  AND line."id" = item."purchase_order_item_id"
  AND po."id" = line."purchase_order_id"
  AND item."exchange_ratio" IS NULL;
