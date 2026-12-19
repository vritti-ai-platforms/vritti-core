ALTER TABLE "commerce"."order_deliveries" ADD COLUMN "transport_document_name" varchar(100);--> statement-breakpoint
ALTER TABLE "commerce"."order_deliveries" ADD COLUMN "transport_document_number" varchar(100);--> statement-breakpoint
ALTER TABLE "commerce"."order_deliveries" ADD COLUMN "transport_document_date" date;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "transport_document_number" varchar(100);--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "transport_document_date" date;--> statement-breakpoint
ALTER TABLE "commerce"."order_deliveries" ADD CONSTRAINT "order_deliveries_transport_document_chk" CHECK (("transport_document_name" is null) = ("transport_document_number" is null) and ("transport_document_number" is null) = ("transport_document_date" is null));--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_transport_document_chk" CHECK (("transport_document_number" is null) = ("transport_document_date" is null) and ("transport_document_number" is null or "type"::text = 'B2B'));