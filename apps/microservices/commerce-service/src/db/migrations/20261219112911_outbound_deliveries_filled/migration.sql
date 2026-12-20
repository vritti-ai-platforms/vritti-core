-- Moves packing from orders onto outbound deliveries. Every shop order not cancelled before it left gets one delivery,
-- with the order's own id so a courier booking (whose target is the order id) still finds it; an order already handed
-- over keeps its delivery's number and hand-over details. B2B orders are refused here: none may exist when this runs.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "commerce"."orders" WHERE "type" = 'B2B') THEN
    RAISE EXCEPTION 'B2B orders exist; convert them to deliveries before moving packing onto deliveries';
  END IF;
  IF EXISTS (SELECT 1 FROM "commerce"."order_deliveries" GROUP BY "order_id" HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'A shop order has more than one delivery';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "commerce"."orders" o
    WHERE o."status"::text IN ('FULFILLED', 'PARTIALLY_FULFILLED', 'CANCELLED_AFTER_FULFILLMENT', 'RETURN_INITIATED', 'RETURNED')
      AND NOT EXISTS (SELECT 1 FROM "commerce"."order_items" i WHERE i."order_id" = o."id" AND i."fulfilled_quantity" > 0)
  ) THEN
    RAISE EXCEPTION 'An order that left the store records nothing fulfilled';
  END IF;
END $$;
--> statement-breakpoint
SELECT setval(
  '"commerce"."outbound_delivery_number_seq"',
  (SELECT "last_value" FROM "commerce"."order_delivery_number_seq"),
  (SELECT "is_called" FROM "commerce"."order_delivery_number_seq")
);
--> statement-breakpoint
INSERT INTO "commerce"."outbound_deliveries" (
  "id", "organization_id", "legal_entity_id", "site_id", "delivery_number", "kind", "status", "shipment_status",
  "on_hold", "hold_reason", "party_id", "ship_to_name", "ship_to_phone", "ship_to_address", "goods_issued_at",
  "logistics_shipment_id", "reversed_at", "transport_document_name", "transport_document_number",
  "transport_document_date", "created_at", "updated_at"
)
SELECT
  o."id",
  o."organization_id",
  o."legal_entity_id",
  o."site_id",
  coalesce(d."delivery_number", 'DLV-' || lpad(nextval('"commerce"."outbound_delivery_number_seq"')::text, 5, '0')),
  'SALE',
  (CASE o."status"::text
    WHEN 'UNFULFILLED' THEN 'WAITING'
    WHEN 'PACKING_IN_PROGRESS' THEN 'PACKING'
    WHEN 'SHIPMENT_PENDING' THEN 'PACKED'
    WHEN 'READY_FOR_PICKUP' THEN 'READY_FOR_PICKUP'
    ELSE 'SHIPPED'
  END)::"commerce"."outbound_delivery_status",
  o."shipment_status"::text::"commerce"."delivery_shipment_status",
  o."on_hold" AND o."status"::text IN ('UNFULFILLED', 'PACKING_IN_PROGRESS'),
  CASE WHEN o."on_hold" AND o."status"::text IN ('UNFULFILLED', 'PACKING_IN_PROGRESS') THEN o."hold_reason" END,
  o."party_id",
  o."customer_name",
  o."customer_phone",
  o."shipment_address",
  CASE
    WHEN o."status"::text IN ('UNFULFILLED', 'PACKING_IN_PROGRESS', 'SHIPMENT_PENDING', 'READY_FOR_PICKUP') THEN NULL
    ELSE coalesce(d."handed_over_at", o."fulfilled_at", o."updated_at")
  END,
  d."logistics_shipment_id",
  d."reversed_at",
  d."transport_document_name",
  d."transport_document_number",
  d."transport_document_date",
  o."created_at",
  o."updated_at"
FROM "commerce"."orders" o
LEFT JOIN "commerce"."order_deliveries" d ON d."order_id" = o."id"
WHERE o."status"::text <> 'CANCELLED_BEFORE_FULFILLMENT'
ORDER BY o."created_at";
--> statement-breakpoint
INSERT INTO "commerce"."outbound_delivery_items" (
  "organization_id", "outbound_delivery_id", "order_item_id", "name", "code", "quantity", "allocated_quantity",
  "fulfilled_quantity", "created_at"
)
SELECT
  i."organization_id",
  o."id",
  i."id",
  i."name",
  i."code",
  CASE WHEN od."status"::text = 'SHIPPED' THEN i."fulfilled_quantity" ELSE i."quantity" END,
  CASE WHEN od."status"::text = 'SHIPPED' THEN least(i."allocated_quantity", i."fulfilled_quantity") ELSE i."allocated_quantity" END,
  i."fulfilled_quantity",
  i."created_at"
FROM "commerce"."order_items" i
JOIN "commerce"."orders" o ON o."id" = i."order_id"
JOIN "commerce"."outbound_deliveries" od ON od."id" = o."id"
WHERE od."status"::text <> 'SHIPPED' OR i."fulfilled_quantity" > 0;
--> statement-breakpoint
UPDATE "commerce"."order_items" i
SET
  "delivered_quantity" = i."fulfilled_quantity",
  "cancelled_quantity" = i."quantity" - i."fulfilled_quantity"
FROM "commerce"."outbound_deliveries" od
WHERE od."id" = i."order_id" AND od."status"::text = 'SHIPPED';
--> statement-breakpoint
INSERT INTO "commerce"."delivery_packages" (
  "id", "organization_id", "legal_entity_id", "site_id", "outbound_delivery_id", "sequence", "packaging_type_id",
  "length", "width", "height", "weight_grams", "sealed_at", "shipping_location_id", "created_at", "updated_at"
)
SELECT
  p."id", p."organization_id", p."legal_entity_id", p."site_id", p."order_id", p."sequence", p."packaging_type_id",
  p."length", p."width", p."height", p."weight_grams", p."sealed_at", p."shipping_location_id", p."created_at",
  p."updated_at"
FROM "commerce"."order_packages" p
JOIN "commerce"."outbound_deliveries" od ON od."id" = p."order_id";
--> statement-breakpoint
INSERT INTO "commerce"."delivery_package_materials" (
  "id", "organization_id", "delivery_package_id", "inventory_item_id", "quantity", "from_type", "created_at"
)
SELECT m."id", m."organization_id", m."order_package_id", m."inventory_item_id", m."quantity", m."from_type", m."created_at"
FROM "commerce"."order_package_inventory_items" m
JOIN "commerce"."delivery_packages" p ON p."id" = m."order_package_id";
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "commerce"."order_item_quant_allocations" a
    JOIN "commerce"."outbound_deliveries" od ON od."id" = a."order_id"
    WHERE a."order_item_id" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM "commerce"."outbound_delivery_items" di
        WHERE di."outbound_delivery_id" = a."order_id" AND di."order_item_id" = a."order_item_id"
      )
  ) THEN
    RAISE EXCEPTION 'Stock is set aside for an order line that left with nothing';
  END IF;
END $$;
--> statement-breakpoint
INSERT INTO "commerce"."delivery_allocations" (
  "id", "organization_id", "outbound_delivery_id", "outbound_delivery_item_id", "inventory_item_id", "quant_id",
  "quantity", "serial_id", "packed_at", "issued_at", "verified_at", "delivery_package_material_id", "created_at"
)
SELECT
  a."id",
  a."organization_id",
  a."order_id",
  di."id",
  a."inventory_item_id",
  a."quant_id",
  a."quantity",
  a."serial_id",
  a."packed_at",
  a."issued_at",
  a."verified_at",
  a."order_package_inventory_item_id",
  a."created_at"
FROM "commerce"."order_item_quant_allocations" a
JOIN "commerce"."outbound_deliveries" od ON od."id" = a."order_id"
LEFT JOIN "commerce"."outbound_delivery_items" di
  ON di."outbound_delivery_id" = a."order_id" AND di."order_item_id" = a."order_item_id";
--> statement-breakpoint
INSERT INTO "commerce"."delivery_package_items" (
  "id", "organization_id", "delivery_package_id", "outbound_delivery_item_id", "delivery_allocation_id", "quantity",
  "created_at"
)
SELECT pi."id", pi."organization_id", pi."order_package_id", di."id", pi."allocation_id", pi."quantity", pi."created_at"
FROM "commerce"."order_package_items" pi
JOIN "commerce"."delivery_packages" p ON p."id" = pi."order_package_id"
JOIN "commerce"."outbound_delivery_items" di
  ON di."outbound_delivery_id" = p."outbound_delivery_id" AND di."order_item_id" = pi."order_item_id";
--> statement-breakpoint
UPDATE "commerce"."customer_billing" b
SET "outbound_delivery_id" = d."order_id"
FROM "commerce"."order_deliveries" d
WHERE d."id" = b."order_delivery_id";
--> statement-breakpoint
UPDATE "commerce"."customer_billing_lines" l
SET "outbound_delivery_item_id" = di."id"
FROM "commerce"."customer_billing" b, "commerce"."outbound_delivery_items" di
WHERE b."id" = l."customer_billing_id"
  AND di."outbound_delivery_id" = b."outbound_delivery_id"
  AND di."order_item_id" = l."order_item_id";
--> statement-breakpoint
UPDATE "commerce"."purchase_orders" po
SET "supplying_site_id" = s."supplying_site_id"
FROM "commerce"."suppliers" s
WHERE s."id" = po."supplier_id" AND s."supplying_site_id" IS NOT NULL;
--> statement-breakpoint
UPDATE "commerce"."orders"
SET "status" = 'UNFULFILLED'
WHERE "status"::text IN ('PACKING_IN_PROGRESS', 'SHIPMENT_PENDING', 'READY_FOR_PICKUP');
--> statement-breakpoint
-- The next migration drops the order columns these constraints read; Postgres would drop the constraints with them and
-- that migration's own DROP CONSTRAINT would then fail, so they move onto the delivery columns here first
ALTER TABLE "commerce"."inbound_deliveries" DROP CONSTRAINT "inbound_deliveries_shipped_chk", ADD CONSTRAINT "inbound_deliveries_shipped_chk" CHECK (("source"::text = 'SHIPPED') = ("outbound_delivery_id" is not null));
--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" DROP CONSTRAINT "customer_billing_lines_item_chk", ADD CONSTRAINT "customer_billing_lines_item_chk" CHECK (("line_type"::text = 'ITEM') = ("outbound_delivery_item_id" is not null) and ("line_type"::text = 'ITEM' or "inventory_item_id" is null));
--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" DROP CONSTRAINT "uq_customer_billing_delivery", ADD CONSTRAINT "uq_customer_billing_delivery" UNIQUE NULLS NOT DISTINCT ("document_type", "outbound_delivery_id", "corrects_invoice_id");
