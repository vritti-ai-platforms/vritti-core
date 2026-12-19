ALTER TYPE "commerce"."order_type" ADD VALUE 'B2B';--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."stock_transfer_issue_lines";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."stock_transfer_issue_lines";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."stock_transfer_issue_lines";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."stock_transfer_issue_lines";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."stock_transfer_issue_lines";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "reach_read_po" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "reach_read_sg" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "reach_read_org" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."stock_transfer_items";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."stock_transfer_items";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."stock_transfer_items";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."stock_transfer_items";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."stock_transfer_items";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."stock_transfer_receipt_lines";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."stock_transfer_receipt_lines";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."stock_transfer_receipt_lines";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."stock_transfer_receipt_lines";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."stock_transfer_receipt_lines";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "reach_read_po_sg" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "reach_read_org" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "reach_read_site" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "reach_read_po_sg" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "reach_read_le" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "reach_read_org" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."stock_transfers";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."stock_transfers";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" DROP CONSTRAINT "sales_invoice_lines_wLYHG4PrF5BT_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" DROP CONSTRAINT "stock_transfer_issue_lines_qyzRyAA7YPLY_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issue_lines" DROP CONSTRAINT "stock_transfer_issue_lines_hRdYXSpB1BW9_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_issues" DROP CONSTRAINT "stock_transfer_issues_stock_transfer_id_stock_transfers_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_items" DROP CONSTRAINT "stock_transfer_items_stock_transfer_id_stock_transfers_id_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" DROP CONSTRAINT "stock_transfer_receipt_lines_qtdbn9hONFSD_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipt_lines" DROP CONSTRAINT "stock_transfer_receipt_lines_TmayAl0UVYkT_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfer_receipts" DROP CONSTRAINT "stock_transfer_receipts_QoSABuRrHa4h_fkey";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" DROP CONSTRAINT "supplier_billing_lines_YVLfLC4qV0T7_fkey";--> statement-breakpoint
DROP TABLE "commerce"."stock_transfer_issue_lines";--> statement-breakpoint
DROP TABLE "commerce"."stock_transfer_issues";--> statement-breakpoint
DROP TABLE "commerce"."stock_transfer_items";--> statement-breakpoint
DROP TABLE "commerce"."stock_transfer_receipt_lines";--> statement-breakpoint
DROP TABLE "commerce"."stock_transfer_receipts";--> statement-breakpoint
DROP TABLE "commerce"."stock_transfers";--> statement-breakpoint
DROP INDEX "commerce"."idx_sales_invoice_lines_transfer_item";--> statement-breakpoint
DROP INDEX "commerce"."idx_supplier_billing_lines_transfer_item";--> statement-breakpoint
ALTER TABLE "commerce"."sales_invoice_lines" DROP COLUMN "stock_transfer_item_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" DROP COLUMN "stock_transfer_item_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" DROP CONSTRAINT "supplier_billing_lines_item_chk", ADD CONSTRAINT "supplier_billing_lines_item_chk" CHECK ("line_type" <> 'ITEM' OR ("purchase_order_item_id" IS NOT NULL AND "inventory_item_id" IS NOT NULL AND "uom_id" IS NOT NULL AND "invoiced_qty" IS NOT NULL AND "free_qty" IS NOT NULL AND "invoiced_primary_qty" IS NOT NULL AND "free_primary_qty" IS NOT NULL AND "cost_category_id" IS NULL));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" DROP CONSTRAINT "supplier_billing_lines_charge_chk", ADD CONSTRAINT "supplier_billing_lines_charge_chk" CHECK ("line_type" <> 'CHARGE' OR ("cost_category_id" IS NOT NULL AND "purchase_order_item_id" IS NULL AND "goods_receipt_item_id" IS NULL AND "goods_receipt_lot_id" IS NULL AND "inventory_item_id" IS NULL));--> statement-breakpoint
DROP TYPE "commerce"."stock_transfer_document_type";--> statement-breakpoint
DROP TYPE "commerce"."stock_transfer_loss_bearer";--> statement-breakpoint
DROP TYPE "commerce"."stock_transfer_receipt_line_type";--> statement-breakpoint
DROP TYPE "commerce"."stock_transfer_status";--> statement-breakpoint
DROP SEQUENCE "commerce"."stock_transfer_issue_number_seq";--> statement-breakpoint
DROP SEQUENCE "commerce"."stock_transfer_number_seq";--> statement-breakpoint
DROP SEQUENCE "commerce"."stock_transfer_receipt_number_seq";