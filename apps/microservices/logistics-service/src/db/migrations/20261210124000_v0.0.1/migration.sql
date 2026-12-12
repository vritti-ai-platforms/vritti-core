CREATE TABLE "logistics"."shipment_packages" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"shipment_id" uuid NOT NULL,
	"package_id" uuid NOT NULL,
	"sequence" integer NOT NULL,
	"awb_number" varchar(100),
	"weight_grams" integer NOT NULL,
	"length_cm" integer,
	"width_cm" integer,
	"height_cm" integer,
	"charged_weight_grams" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_shipment_packages_shipment_package" UNIQUE("shipment_id","package_id")
);
--> statement-breakpoint
ALTER TABLE "logistics"."shipment_packages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_shipment_packages_shipment" ON "logistics"."shipment_packages" ("shipment_id");--> statement-breakpoint
ALTER TABLE "logistics"."shipment_packages" ADD CONSTRAINT "shipment_packages_shipment_id_shipments_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "logistics"."shipments"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "logistics"."shipment_packages" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));