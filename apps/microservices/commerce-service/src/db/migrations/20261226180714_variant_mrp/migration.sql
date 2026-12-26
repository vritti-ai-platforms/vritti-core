ALTER TABLE "commerce"."offering_variants" ADD COLUMN "inventory_item_mrp_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD COLUMN "mrp_amount" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD COLUMN "mrp_currency_code" varchar(3);--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" DROP CONSTRAINT "uq_catalog_listings";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD CONSTRAINT "uq_catalog_listings" UNIQUE("catalog_id","offering_variant_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variants_mrp" ON "commerce"."offering_variants" ("inventory_item_mrp_id");--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD CONSTRAINT "offering_variants_nxYvyi7IhFwa_fkey" FOREIGN KEY ("inventory_item_mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD CONSTRAINT "offering_variants_mrp_chk" CHECK (("mrp_amount" is null) = ("mrp_currency_code" is null)
        and ("inventory_item_mrp_id" is null or "mrp_amount" is not null)
        and ("mrp_amount" is null or "mrp_amount" > 0));