ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP CONSTRAINT "uq_inventory_item_sourcing_rules";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP CONSTRAINT "inventory_item_sourcing_rules_state_chk";--> statement-breakpoint
DROP INDEX "commerce"."uq_inventory_item_sourcing_rules_preferred";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP COLUMN "is_preferred";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" DROP COLUMN "is_blocked";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ALTER COLUMN "rule" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_inventory_item_sourcing_rules_item_site" ON "commerce"."inventory_item_sourcing_rules" ("inventory_item_id","site_id","supplier_id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD CONSTRAINT "inventory_item_sourcing_rules_order_chk" CHECK (("rule" = 'ALLOWED') = ("sort_key" IS NOT NULL));