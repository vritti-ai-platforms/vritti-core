ALTER TABLE "commerce"."catalog_listings" DROP CONSTRAINT "catalog_listings_LU4oACJfLXku_fkey";--> statement-breakpoint
DROP INDEX "commerce"."idx_catalog_listings_mrp";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" DROP COLUMN "inventory_item_mrp_id";