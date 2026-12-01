CREATE SCHEMA "logistics";
--> statement-breakpoint
CREATE TYPE "logistics"."logistics_account_mode" AS ENUM('TEST', 'LIVE');--> statement-breakpoint
CREATE TYPE "logistics"."shipment_event_source" AS ENUM('API', 'WEBHOOK', 'POLL');--> statement-breakpoint
CREATE TYPE "logistics"."shipment_payment_mode" AS ENUM('PREPAID', 'COD');--> statement-breakpoint
CREATE TYPE "logistics"."shipment_status" AS ENUM('CREATED', 'BOOKING_FAILED', 'BOOKED', 'PICKUP_SCHEDULED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNING', 'RETURNED', 'CANCELLED', 'LOST');--> statement-breakpoint
CREATE TYPE "logistics"."webhook_event_status" AS ENUM('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED');--> statement-breakpoint
CREATE TABLE "logistics"."shipment_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"shipment_id" uuid NOT NULL,
	"status" "logistics"."shipment_status" NOT NULL,
	"provider_status" varchar(100) NOT NULL,
	"provider_status_text" varchar(200),
	"remarks" text,
	"location" varchar(200),
	"source" "logistics"."shipment_event_source" NOT NULL,
	"webhook_event_id" uuid,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_shipment_events_shipment_status_time" UNIQUE("shipment_id","provider_status","occurred_at")
);
--> statement-breakpoint
ALTER TABLE "logistics"."shipment_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "logistics"."shipments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid,
	"site_id" uuid,
	"account_id" uuid NOT NULL,
	"provider_code" varchar(100) NOT NULL,
	"mode" "logistics"."logistics_account_mode" NOT NULL,
	"reference_type" varchar(100) NOT NULL,
	"reference_id" varchar(200) NOT NULL,
	"target_id" uuid,
	"idempotency_key" varchar(100) NOT NULL,
	"status" "logistics"."shipment_status" DEFAULT 'CREATED'::"logistics"."shipment_status" NOT NULL,
	"provider_status" varchar(100),
	"awb_number" varchar(100),
	"provider_order_id" varchar(100),
	"payment_mode" "logistics"."shipment_payment_mode" NOT NULL,
	"cod_amount" bigint DEFAULT 0 NOT NULL,
	"declared_value" bigint NOT NULL,
	"currency" char(3) NOT NULL,
	"weight_grams" integer NOT NULL,
	"length_cm" integer,
	"width_cm" integer,
	"height_cm" integer,
	"pickup_address" jsonb NOT NULL,
	"delivery_address" jsonb NOT NULL,
	"return_address" jsonb NOT NULL,
	"items" jsonb NOT NULL,
	"label_url" varchar(2048),
	"tracking_url" varchar(2048),
	"failure_code" varchar(100),
	"failure_message" text,
	"metadata" jsonb,
	"expected_delivery_at" timestamp with time zone,
	"booked_at" timestamp with time zone,
	"picked_up_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"last_synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_shipments_org_idempotency_key" UNIQUE("organization_id","idempotency_key")
);
--> statement-breakpoint
ALTER TABLE "logistics"."shipments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "logistics"."webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"account_id" uuid NOT NULL,
	"provider_code" varchar(100) NOT NULL,
	"dedupe_key" varchar(150) NOT NULL,
	"event_type" varchar(100) NOT NULL,
	"awb_number" varchar(100),
	"payload_hash" varchar(64) NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "logistics"."webhook_event_status" DEFAULT 'RECEIVED'::"logistics"."webhook_event_status" NOT NULL,
	"error" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	CONSTRAINT "uq_webhook_events_org_provider_dedupe" UNIQUE("organization_id","provider_code","dedupe_key")
);
--> statement-breakpoint
ALTER TABLE "logistics"."webhook_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_shipment_events_shipment" ON "logistics"."shipment_events" ("shipment_id","occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_shipments_account_awb" ON "logistics"."shipments" ("account_id","awb_number") WHERE awb_number IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_shipments_org_status" ON "logistics"."shipments" ("organization_id","status");--> statement-breakpoint
CREATE INDEX "idx_shipments_reference" ON "logistics"."shipments" ("organization_id","reference_type","reference_id");--> statement-breakpoint
CREATE INDEX "idx_shipments_target" ON "logistics"."shipments" ("organization_id","target_id");--> statement-breakpoint
CREATE INDEX "idx_shipments_account" ON "logistics"."shipments" ("account_id");--> statement-breakpoint
CREATE INDEX "idx_shipments_sync" ON "logistics"."shipments" ("status","last_synced_at");--> statement-breakpoint
CREATE INDEX "idx_webhook_events_account_received" ON "logistics"."webhook_events" ("account_id","received_at");--> statement-breakpoint
CREATE INDEX "idx_webhook_events_awb" ON "logistics"."webhook_events" ("organization_id","awb_number");--> statement-breakpoint
ALTER TABLE "logistics"."shipment_events" ADD CONSTRAINT "shipment_events_shipment_id_shipments_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "logistics"."shipments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "logistics"."shipment_events" ADD CONSTRAINT "shipment_events_webhook_event_id_webhook_events_id_fkey" FOREIGN KEY ("webhook_event_id") REFERENCES "logistics"."webhook_events"("id") ON DELETE SET NULL;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "logistics"."shipment_events" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "logistics"."shipments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "logistics"."webhook_events" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));