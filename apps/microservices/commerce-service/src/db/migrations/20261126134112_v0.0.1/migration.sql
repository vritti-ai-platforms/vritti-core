ALTER TYPE "commerce"."location_role" ADD VALUE 'SHIPPING';--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD COLUMN "packed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ALTER COLUMN "order_item_id" DROP NOT NULL;