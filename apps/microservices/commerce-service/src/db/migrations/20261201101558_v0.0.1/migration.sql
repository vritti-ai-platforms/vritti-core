ALTER TABLE "commerce"."supplier_item_prices" DROP COLUMN "site_id";--> statement-breakpoint
ALTER TABLE "commerce"."site_purchasing_settings" ALTER COLUMN "purchasing_organization_id" SET NOT NULL;