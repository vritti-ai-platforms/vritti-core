ALTER TABLE "commerce"."orders" ALTER COLUMN "delivery_status" SET DATA TYPE text;--> statement-breakpoint
-- PICKED_UP is gone: a shipment the courier collected is in transit
UPDATE "commerce"."orders" SET "delivery_status" = 'IN_TRANSIT' WHERE "delivery_status" = 'PICKED_UP';--> statement-breakpoint
DROP TYPE "commerce"."order_delivery_status";--> statement-breakpoint
CREATE TYPE "commerce"."order_delivery_status" AS ENUM('NOT_SHIPPED', 'PICKUP_PENDING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERY_ATTEMPTED', 'DELIVERED', 'DELIVERY_FAILED', 'RTO_INITIATED', 'RTO_IN_TRANSIT', 'RTO_DELIVERED', 'LOST', 'CANCELLED');--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "delivery_status" SET DATA TYPE "commerce"."order_delivery_status" USING "delivery_status"::"commerce"."order_delivery_status";