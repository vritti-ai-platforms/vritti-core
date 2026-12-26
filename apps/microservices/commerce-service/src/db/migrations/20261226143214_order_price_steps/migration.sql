CREATE TABLE "commerce"."order_item_prices" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_item_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"step_number" integer NOT NULL,
	"kind" "commerce"."pricing_scheme_step_kind" NOT NULL,
	"price_element_id" uuid,
	"catalog_price_record_id" uuid,
	"tax_component_id" uuid,
	"name" varchar(255) NOT NULL,
	"basis" bigint,
	"percent" numeric(7,4),
	"rate" bigint,
	"value" bigint NOT NULL,
	"is_replaced" boolean DEFAULT false NOT NULL,
	"is_statistical" boolean DEFAULT false NOT NULL,
	"is_excluded" boolean DEFAULT false NOT NULL,
	"is_tax" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_item_prices_item_position" UNIQUE("order_item_id","position")
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_item_prices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ADD COLUMN "tax_value" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ADD COLUMN "price_steps" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_order_item_prices_element" ON "commerce"."order_item_prices" ("price_element_id");--> statement-breakpoint
CREATE INDEX "idx_order_item_prices_record" ON "commerce"."order_item_prices" ("catalog_price_record_id");--> statement-breakpoint
CREATE INDEX "idx_order_item_prices_tax_component" ON "commerce"."order_item_prices" ("tax_component_id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_prices" ADD CONSTRAINT "order_item_prices_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_prices" ADD CONSTRAINT "order_item_prices_price_element_id_price_elements_id_fkey" FOREIGN KEY ("price_element_id") REFERENCES "commerce"."price_elements"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_prices" ADD CONSTRAINT "order_item_prices_ha3Z3P4Tx4bG_fkey" FOREIGN KEY ("catalog_price_record_id") REFERENCES "commerce"."catalog_price_records"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_prices" ADD CONSTRAINT "order_item_prices_tax_component_id_tax_components_id_fkey" FOREIGN KEY ("tax_component_id") REFERENCES "commerce"."tax_components"("id") ON DELETE SET NULL;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_item_prices" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));