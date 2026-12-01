-- Site prices end: purchasing is maintained by the purchasing organization only
DELETE FROM "commerce"."supplier_item_prices" WHERE "site_id" IS NOT NULL;--> statement-breakpoint
DROP TRIGGER IF EXISTS "trg_suppliers_sync_enrollment_active" ON "commerce"."suppliers";--> statement-breakpoint
DROP TRIGGER IF EXISTS "trg_supplier_enrollments_seed_supplier_active" ON "commerce"."supplier_enrollments";--> statement-breakpoint
DROP FUNCTION IF EXISTS "commerce"."sync_supplier_enrollment_supplier_active"();--> statement-breakpoint
DROP FUNCTION IF EXISTS "commerce"."seed_supplier_enrollment_supplier_active"();
