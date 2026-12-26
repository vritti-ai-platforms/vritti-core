ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "per_quantity" numeric(12,3) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "uom_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD COLUMN "scale_uom_id" uuid;--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_uom" ON "commerce"."catalog_price_records" ("uom_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_scale_uom" ON "commerce"."catalog_price_records" ("scale_uom_id");--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_scale_uom_id_uom_id_fkey" FOREIGN KEY ("scale_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_unit_chk" CHECK (("amount" is null) = ("uom_id" is null));--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_per_quantity_chk" CHECK ("per_quantity" > 0);