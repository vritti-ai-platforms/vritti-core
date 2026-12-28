CREATE TYPE "payments"."payment_part_refund_status" AS ENUM('PENDING', 'REFUNDED', 'FAILED');--> statement-breakpoint
CREATE TABLE "payments"."payment_part_refunds" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"intent_id" uuid NOT NULL,
	"reference_id" varchar(200) NOT NULL,
	"amount" bigint NOT NULL,
	"status" "payments"."payment_part_refund_status" DEFAULT 'PENDING'::"payments"."payment_part_refund_status" NOT NULL,
	"merchant_refund_id" varchar(40) NOT NULL,
	"provider_refund_id" varchar(100),
	"failure_message" text,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_payment_part_refunds_intent_reference" UNIQUE("intent_id","reference_id"),
	CONSTRAINT "payment_part_refunds_amount_chk" CHECK ("amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "payments"."payment_part_refunds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_payment_part_refunds_org_status" ON "payments"."payment_part_refunds" ("organization_id","status");--> statement-breakpoint
ALTER TABLE "payments"."payment_part_refunds" ADD CONSTRAINT "payment_part_refunds_intent_id_payment_intents_id_fkey" FOREIGN KEY ("intent_id") REFERENCES "payments"."payment_intents"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "payments"."payment_part_refunds" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));