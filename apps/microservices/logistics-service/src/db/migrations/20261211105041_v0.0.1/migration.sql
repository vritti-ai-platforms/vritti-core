ALTER TABLE "logistics"."shipment_packages" ADD COLUMN "status" "logistics"."shipment_status" DEFAULT 'PICKUP_PENDING'::"logistics"."shipment_status" NOT NULL;--> statement-breakpoint
ALTER TABLE "logistics"."shipment_packages" ADD COLUMN "status_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ADD COLUMN "charge_amount" bigint;--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ADD COLUMN "charge_tax_amount" bigint;