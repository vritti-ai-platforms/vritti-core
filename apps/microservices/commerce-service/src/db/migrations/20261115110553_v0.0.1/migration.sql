CREATE TYPE "commerce"."order_delivery_status" AS ENUM('NOT_SHIPPED', 'PICKUP_PENDING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERY_ATTEMPTED', 'DELIVERED', 'DELIVERY_FAILED', 'RTO_INITIATED', 'RTO_IN_TRANSIT', 'RTO_DELIVERED', 'LOST', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."order_payment_status" AS ENUM('PAID', 'PARTIALLY_PAID', 'COD', 'COD_PAID', 'REFUND_INITIATED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REFUND_FAILED');--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD COLUMN "fulfilled_quantity" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "delivery_status" "commerce"."order_delivery_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "payment_status" "commerce"."order_payment_status";--> statement-breakpoint
-- Existing orders: one paid through a payment intent is PAID, one staff placed without a payment is COD
UPDATE "commerce"."orders" SET "payment_status" = CASE WHEN "payment_intent_id" IS NOT NULL THEN 'PAID' ELSE 'COD' END::"commerce"."order_payment_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "payment_status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "on_hold" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "hold_reason" text;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "fulfilled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "delivered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
-- Old statuses onto the new ones while the column is text: waiting ones are UNFULFILLED, ones being prepared IN_PROGRESS
UPDATE "commerce"."orders" SET "status" = CASE "status" WHEN 'PENDING' THEN 'UNFULFILLED' WHEN 'ACCEPTED' THEN 'UNFULFILLED' WHEN 'PREPARING' THEN 'IN_PROGRESS' WHEN 'READY' THEN 'IN_PROGRESS' ELSE "status" END;--> statement-breakpoint
DROP TYPE "commerce"."order_status";--> statement-breakpoint
CREATE TYPE "commerce"."order_status" AS ENUM('UNFULFILLED', 'IN_PROGRESS', 'PARTIALLY_FULFILLED', 'FULFILLED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'RETURN_INITIATED', 'RETURNED');--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DATA TYPE "commerce"."order_status" USING "status"::"commerce"."order_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DEFAULT 'UNFULFILLED'::"commerce"."order_status";--> statement-breakpoint
-- Existing delivery orders get the delivery status their order status implies; a completed order's items were handed over
UPDATE "commerce"."orders" SET "delivery_status" = CASE "status" WHEN 'CANCELLED' THEN 'CANCELLED' WHEN 'COMPLETED' THEN 'DELIVERED' ELSE 'NOT_SHIPPED' END::"commerce"."order_delivery_status" WHERE "type" = 'DELIVERY';--> statement-breakpoint
UPDATE "commerce"."order_items" SET "fulfilled_quantity" = "quantity" WHERE "order_id" IN (SELECT "id" FROM "commerce"."orders" WHERE "status" = 'COMPLETED');--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP COLUMN "confirmed_at";--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP COLUMN "ready_at";