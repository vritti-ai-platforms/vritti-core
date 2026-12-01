CREATE TYPE "commerce"."order_item_packing_status" AS ENUM('PENDING', 'PACKED', 'UNAVAILABLE');--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD COLUMN "packing_status" "commerce"."order_item_packing_status" DEFAULT 'PENDING'::"commerce"."order_item_packing_status" NOT NULL;--> statement-breakpoint
-- Orders already handed over were packed in full
UPDATE "commerce"."order_items" SET "packing_status" = 'PACKED' WHERE "order_id" IN (SELECT "id" FROM "commerce"."orders" WHERE "status" NOT IN ('UNFULFILLED', 'IN_PROGRESS', 'CANCELLED'));