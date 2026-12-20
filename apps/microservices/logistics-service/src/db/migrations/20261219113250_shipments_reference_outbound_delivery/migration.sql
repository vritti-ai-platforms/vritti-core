-- Commerce books couriers for outbound deliveries now; each existing order became a delivery with the order's id
UPDATE "logistics"."shipments" SET "reference_type" = 'outbound-delivery' WHERE "reference_type" = 'order';
