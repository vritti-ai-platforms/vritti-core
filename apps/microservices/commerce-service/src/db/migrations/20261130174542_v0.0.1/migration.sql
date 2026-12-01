ALTER TABLE "commerce"."purchases" DROP COLUMN "legal_entity_id";--> statement-breakpoint
ALTER TABLE "commerce"."purchases" DROP COLUMN "site_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" DROP COLUMN "legal_entity_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_sites" DROP COLUMN "legal_entity_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_sites" DROP COLUMN "owner_site_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" DROP COLUMN "legal_entity_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" DROP COLUMN "site_id";--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP COLUMN "legal_entity_id";--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP COLUMN "currency_code";--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP COLUMN "currency_codes";--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP COLUMN "default_payment_term_id";--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" DROP COLUMN "payment_blocked";