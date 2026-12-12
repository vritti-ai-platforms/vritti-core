CREATE TYPE "commerce"."sourcing_rule" AS ENUM('ALLOWED', 'BLOCKED');--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD COLUMN "rule" "commerce"."sourcing_rule";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sourcing_rules" ADD COLUMN "sort_key" text COLLATE "C";