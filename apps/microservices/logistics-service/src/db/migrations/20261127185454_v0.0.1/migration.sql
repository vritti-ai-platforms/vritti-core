ALTER TABLE "logistics"."shipments" ADD COLUMN "status_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ADD COLUMN "remarks" text;--> statement-breakpoint
UPDATE "logistics"."shipments" s SET "remarks" = e."remarks" FROM "logistics"."shipment_events" e WHERE e."shipment_id" = s."id" AND e."source" = 'API' AND e."remarks" IS NOT NULL;--> statement-breakpoint
UPDATE "logistics"."shipments" s SET "status_at" = l."occurred_at" FROM (SELECT "shipment_id", max("occurred_at") AS "occurred_at" FROM "logistics"."shipment_events" WHERE "source" <> 'API' GROUP BY "shipment_id") l WHERE l."shipment_id" = s."id";--> statement-breakpoint
DROP POLICY "org_isolation" ON "logistics"."shipment_events";--> statement-breakpoint
DROP TABLE "logistics"."shipment_events";--> statement-breakpoint
DROP INDEX "logistics"."idx_shipments_sync";--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
DROP TYPE "logistics"."shipment_status";--> statement-breakpoint
DELETE FROM "logistics"."shipments" WHERE "status" = 'BOOKING_FAILED' OR ("status" = 'CREATED' AND "awb_number" IS NULL);--> statement-breakpoint
UPDATE "logistics"."shipments" SET "status" = 'PICKUP_PENDING' WHERE "status" IN ('CREATED', 'BOOKED', 'PICKUP_SCHEDULED');--> statement-breakpoint
UPDATE "logistics"."shipments" SET "status" = 'IN_TRANSIT' WHERE "status" = 'PICKED_UP';--> statement-breakpoint
CREATE TYPE "logistics"."shipment_status" AS ENUM('PICKUP_PENDING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNING', 'RETURNED', 'CANCELLED', 'LOST');--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ALTER COLUMN "status" SET DATA TYPE "logistics"."shipment_status" USING "status"::"logistics"."shipment_status";--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ALTER COLUMN "status" SET DEFAULT 'PICKUP_PENDING'::"logistics"."shipment_status";--> statement-breakpoint
ALTER TABLE "logistics"."shipments" DROP COLUMN "failure_code";--> statement-breakpoint
ALTER TABLE "logistics"."shipments" DROP COLUMN "failure_message";--> statement-breakpoint
ALTER TABLE "logistics"."shipments" DROP COLUMN "last_synced_at";--> statement-breakpoint
DROP TYPE "logistics"."shipment_event_source";
