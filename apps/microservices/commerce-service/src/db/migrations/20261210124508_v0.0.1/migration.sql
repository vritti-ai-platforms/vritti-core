ALTER TABLE "commerce"."supplier_source_list" RENAME TO "supplier_sourcing_rules";--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" RENAME COLUMN "supplier_items_required" TO "sourcing_rules_required";--> statement-breakpoint
ALTER TABLE "commerce"."site_purchasing_settings" RENAME COLUMN "supplier_items_required" TO "sourcing_rules_required";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_sourcing_rules" RENAME CONSTRAINT "supplier_source_list_validity_chk" TO "supplier_sourcing_rules_validity_chk";--> statement-breakpoint
ALTER INDEX "commerce"."uq_supplier_source_list_preferred" RENAME TO "uq_supplier_sourcing_rules_preferred";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_source_list_site" RENAME TO "idx_supplier_sourcing_rules_site";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_source_list_item" RENAME TO "idx_supplier_sourcing_rules_item";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_source_list_le" RENAME TO "idx_supplier_sourcing_rules_le";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_source_list_purchasing_org" RENAME TO "idx_supplier_sourcing_rules_purchasing_org";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_sourcing_rules" RENAME CONSTRAINT "uq_supplier_source_list" TO "uq_supplier_sourcing_rules";