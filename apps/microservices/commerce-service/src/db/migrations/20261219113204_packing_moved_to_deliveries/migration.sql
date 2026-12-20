DROP POLICY "org_isolation" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "reach_read_po_sg" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."order_deliveries";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."order_package_inventory_items";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."order_package_inventory_items";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."order_package_inventory_items";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."order_package_inventory_items";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."order_package_inventory_items";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."order_package_items";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."order_package_items";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."order_package_items";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."order_package_items";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."order_package_items";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "reach_read_po_sg" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."order_packages";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."order_item_quant_allocations";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" DROP CONSTRAINT "customer_billing_order_id_orders_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" DROP CONSTRAINT "customer_billing_order_delivery_id_order_deliveries_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" DROP CONSTRAINT "customer_billing_lines_order_item_id_order_items_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" DROP CONSTRAINT "inbound_deliveries_order_delivery_id_order_deliveries_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."order_package_inventory_items" DROP CONSTRAINT "order_package_inventory_items_CjkSfdoZgevU_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" DROP CONSTRAINT "order_package_items_order_package_id_order_packages_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" DROP CONSTRAINT "order_package_items_Bbmeahji3T9i_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" DROP CONSTRAINT "order_packages_order_delivery_id_order_deliveries_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" DROP CONSTRAINT "order_item_quant_allocations_wZ99YKHevTZT_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" DROP CONSTRAINT "order_item_quant_allocations_zjKcdKTDFhdS_fkey";--> statement-breakpoint
DROP TABLE "commerce"."order_deliveries";--> statement-breakpoint
DROP TABLE "commerce"."order_package_inventory_items";--> statement-breakpoint
DROP TABLE "commerce"."order_package_items";--> statement-breakpoint
DROP TABLE "commerce"."order_packages";--> statement-breakpoint
DROP TABLE "commerce"."order_item_quant_allocations";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" DROP CONSTRAINT "uq_inbound_deliveries_order_delivery";--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP CONSTRAINT "orders_transport_document_chk";--> statement-breakpoint
DROP INDEX "commerce"."idx_customer_billing_order";--> statement-breakpoint
DROP INDEX "commerce"."idx_customer_billing_lines_order_item";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
DROP TYPE "commerce"."order_status";--> statement-breakpoint
CREATE TYPE "commerce"."order_status" AS ENUM('UNFULFILLED', 'FULFILLED', 'PARTIALLY_FULFILLED', 'CANCELLED_BEFORE_FULFILLMENT', 'CANCELLED_AFTER_FULFILLMENT', 'RETURN_INITIATED', 'RETURNED');--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DATA TYPE "commerce"."order_status" USING "status"::"commerce"."order_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DEFAULT 'UNFULFILLED'::"commerce"."order_status";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" DROP COLUMN "order_id";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" DROP COLUMN "order_delivery_id";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" DROP COLUMN "order_item_id";--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" DROP COLUMN "order_delivery_id";--> statement-breakpoint
ALTER TABLE "commerce"."order_items" DROP COLUMN "fulfilled_quantity";--> statement-breakpoint
ALTER TABLE "commerce"."order_items" DROP COLUMN "shipped_quantity";--> statement-breakpoint
ALTER TABLE "commerce"."order_items" DROP COLUMN "allocated_quantity";--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP COLUMN "shipment_status";--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP COLUMN "transport_document_number";--> statement-breakpoint
ALTER TABLE "commerce"."orders" DROP COLUMN "transport_document_date";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ALTER COLUMN "outbound_delivery_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" DROP CONSTRAINT "uq_customer_billing_delivery";--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "uq_customer_billing_delivery" UNIQUE NULLS NOT DISTINCT("document_type","outbound_delivery_id","corrects_invoice_id");--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing_lines" DROP CONSTRAINT "customer_billing_lines_item_chk", ADD CONSTRAINT "customer_billing_lines_item_chk" CHECK (("line_type"::text = 'ITEM') = ("outbound_delivery_item_id" is not null) and ("line_type"::text = 'ITEM' or "inventory_item_id" is null));--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" DROP CONSTRAINT "inbound_deliveries_shipped_chk", ADD CONSTRAINT "inbound_deliveries_shipped_chk" CHECK (("source"::text = 'SHIPPED') = ("outbound_delivery_id" is not null));--> statement-breakpoint
DROP TYPE "commerce"."order_shipment_status";--> statement-breakpoint
DROP SEQUENCE "commerce"."order_delivery_number_seq";