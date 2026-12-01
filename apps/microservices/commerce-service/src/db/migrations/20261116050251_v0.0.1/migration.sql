ALTER TABLE "commerce"."order_items" DROP COLUMN "packing_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DEFAULT 'UNFULFILLED'::"commerce"."order_status";--> statement-breakpoint
DROP TYPE "commerce"."order_item_packing_status";