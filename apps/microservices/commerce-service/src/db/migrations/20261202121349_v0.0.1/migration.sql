CREATE TABLE "commerce"."packaging_type_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"packaging_type_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_packaging_type_items_type_item" UNIQUE("packaging_type_id","inventory_item_id"),
	CONSTRAINT "packaging_type_items_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."packaging_type_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."packaging_types" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"length" numeric(12,3) NOT NULL,
	"width" numeric(12,3) NOT NULL,
	"height" numeric(12,3) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_packaging_types_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_packaging_types_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "packaging_types_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "packaging_types_measures_chk" CHECK ("length" > 0 AND "width" > 0 AND "height" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."packaging_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_packaging_type_items_type" ON "commerce"."packaging_type_items" ("packaging_type_id");--> statement-breakpoint
CREATE INDEX "idx_packaging_types_org" ON "commerce"."packaging_types" ("organization_id");--> statement-breakpoint
ALTER TABLE "commerce"."packaging_type_items" ADD CONSTRAINT "packaging_type_items_packaging_type_id_packaging_types_id_fkey" FOREIGN KEY ("packaging_type_id") REFERENCES "commerce"."packaging_types"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."packaging_type_items" ADD CONSTRAINT "packaging_type_items_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."packaging_type_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."packaging_types" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));