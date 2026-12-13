CREATE TABLE "commerce"."order_item_components" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_item_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"uom_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"inventory_item_name" varchar(255) NOT NULL,
	"inventory_item_sku" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_item_components_item_inventory_uom" UNIQUE("order_item_id","inventory_item_id","uom_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_item_components" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ALTER COLUMN "offering_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ALTER COLUMN "offering_variant_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "offering_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ALTER COLUMN "offering_variant_id" DROP NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_checkout_lines_variant" ON "commerce"."checkout_lines" ("offering_variant_id");--> statement-breakpoint
CREATE INDEX "idx_checkout_lines_offering" ON "commerce"."checkout_lines" ("offering_id");--> statement-breakpoint
CREATE INDEX "idx_order_item_components_inventory_item" ON "commerce"."order_item_components" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_order_items_offering" ON "commerce"."order_items" ("offering_id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_components" ADD CONSTRAINT "order_item_components_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_components" ADD CONSTRAINT "order_item_components_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_components" ADD CONSTRAINT "order_item_components_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" DROP CONSTRAINT "checkout_lines_offering_id_offerings_id_fkey", ADD CONSTRAINT "checkout_lines_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" DROP CONSTRAINT "checkout_lines_offering_variant_id_offering_variants_id_fkey", ADD CONSTRAINT "checkout_lines_offering_variant_id_offering_variants_id_fkey" FOREIGN KEY ("offering_variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" DROP CONSTRAINT "order_items_offering_id_offerings_id_fkey", ADD CONSTRAINT "order_items_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" DROP CONSTRAINT "order_items_offering_variant_id_offering_variants_id_fkey", ADD CONSTRAINT "order_items_offering_variant_id_offering_variants_id_fkey" FOREIGN KEY ("offering_variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE SET NULL;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_item_components" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));