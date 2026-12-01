ALTER TABLE "commerce"."orders" ADD COLUMN "cancelled_by_customer" boolean;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
UPDATE "commerce"."orders" SET "status" = 'PACKING_IN_PROGRESS' WHERE "status" = 'IN_PROGRESS';--> statement-breakpoint
UPDATE "commerce"."orders" SET "cancelled_by_customer" = false WHERE "status" = 'CANCELLED';--> statement-breakpoint
UPDATE "commerce"."orders" SET "status" = 'CANCELLED_BEFORE_FULFILLMENT' WHERE "status" = 'CANCELLED';--> statement-breakpoint
UPDATE "commerce"."orders" o SET "status" = CASE WHEN EXISTS (SELECT 1 FROM "commerce"."order_items" i WHERE i."order_id" = o."id" AND i."fulfilled_quantity" < i."quantity") THEN 'PARTIALLY_FULFILLED' ELSE 'FULFILLED' END WHERE o."status" IN ('DELIVERED', 'COMPLETED');--> statement-breakpoint
DROP TYPE "commerce"."order_status";--> statement-breakpoint
CREATE TYPE "commerce"."order_status" AS ENUM('UNFULFILLED', 'PACKING_IN_PROGRESS', 'SHIPMENT_PENDING', 'READY_FOR_PICKUP', 'FULFILLED', 'PARTIALLY_FULFILLED', 'CANCELLED_BEFORE_FULFILLMENT', 'CANCELLED_AFTER_FULFILLMENT', 'RETURN_INITIATED', 'RETURNED');--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DATA TYPE "commerce"."order_status" USING "status"::"commerce"."order_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DEFAULT 'UNFULFILLED'::"commerce"."order_status";