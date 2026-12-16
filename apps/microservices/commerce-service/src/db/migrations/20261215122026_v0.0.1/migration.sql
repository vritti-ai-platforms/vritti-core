ALTER TYPE "commerce"."stock_transfer_document_type" RENAME VALUE 'DELIVERY_CHALLAN' TO 'DELIVERY_NOTE';--> statement-breakpoint
UPDATE "commerce"."orders" SET "shipment_address" = ("shipment_address" - 'pincode') || jsonb_build_object('postalCode', "shipment_address"->'pincode') WHERE "shipment_address" ? 'pincode';--> statement-breakpoint
UPDATE "commerce"."sales_invoices" SET "seller_address" = ("seller_address" - 'pincode') || jsonb_build_object('postalCode', "seller_address"->'pincode') WHERE "seller_address" ? 'pincode';--> statement-breakpoint
UPDATE "commerce"."sales_invoices" SET "buyer_address" = ("buyer_address" - 'pincode') || jsonb_build_object('postalCode', "buyer_address"->'pincode') WHERE "buyer_address" ? 'pincode';--> statement-breakpoint
UPDATE "commerce"."stock_transfer_issues" SET "sender_address" = ("sender_address" - 'pincode') || jsonb_build_object('postalCode', "sender_address"->'pincode') WHERE "sender_address" ? 'pincode';--> statement-breakpoint
UPDATE "commerce"."stock_transfer_issues" SET "receiver_address" = ("receiver_address" - 'pincode') || jsonb_build_object('postalCode', "receiver_address"->'pincode') WHERE "receiver_address" ? 'pincode';
