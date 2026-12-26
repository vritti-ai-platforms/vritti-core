DROP POLICY "org_isolation" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "reach_read_so" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "reach_read_po" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."customers";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."customers";--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP CONSTRAINT "orders_customer_id_customers_id_fkey";--> statement-breakpoint
DROP TABLE "commerce"."customers";--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP COLUMN "customer_id";