CREATE TYPE "commerce"."transit_loss_bearer" AS ENUM('SUPPLYING', 'RECEIVING');--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD COLUMN "written_off_quantity" numeric(12,3) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD COLUMN "written_off_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" ADD COLUMN "transit_loss_borne_by" "commerce"."transit_loss_bearer";--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" ADD COLUMN "write_off_reason" varchar(500);--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_written_off_chk" CHECK ("written_off_quantity" >= 0 AND "written_off_quantity" <= "received_qty" - "rejected_quantity");--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" ADD CONSTRAINT "goods_receipts_transit_loss_chk" CHECK ("transit_loss_borne_by" IS NULL OR "write_off_reason" IS NOT NULL);