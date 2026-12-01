ALTER TABLE "commerce"."orders" RENAME COLUMN "delivery_address" TO "shipment_address";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "shipment_pincode" varchar(10);--> statement-breakpoint
UPDATE "commerce"."orders" SET "shipment_pincode" = left("shipment_address"->>'pincode', 10) WHERE "shipment_address"->>'pincode' IS NOT NULL;
