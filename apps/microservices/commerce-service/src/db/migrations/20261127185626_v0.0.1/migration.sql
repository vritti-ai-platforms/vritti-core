ALTER TYPE "commerce"."order_delivery_status" RENAME TO "order_shipment_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" RENAME COLUMN "delivery_status" TO "shipment_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "shipment_status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "commerce"."order_shipment_status";--> statement-breakpoint
UPDATE "commerce"."orders" SET "shipment_status" = 'DELIVERY_FAILED' WHERE "shipment_status" = 'DELIVERY_ATTEMPTED';--> statement-breakpoint
UPDATE "commerce"."orders" SET "shipment_status" = 'RETURNING' WHERE "shipment_status" IN ('RTO_INITIATED', 'RTO_IN_TRANSIT');--> statement-breakpoint
UPDATE "commerce"."orders" SET "shipment_status" = 'RETURNED' WHERE "shipment_status" = 'RTO_DELIVERED';--> statement-breakpoint
CREATE TYPE "commerce"."order_shipment_status" AS ENUM('NOT_SHIPPED', 'PICKUP_PENDING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNING', 'RETURNED', 'LOST', 'CANCELLED');--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "shipment_status" SET DATA TYPE "commerce"."order_shipment_status" USING "shipment_status"::"commerce"."order_shipment_status";