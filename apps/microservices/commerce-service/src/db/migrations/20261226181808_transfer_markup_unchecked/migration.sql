ALTER TABLE "commerce"."b2b_order_terms" DROP CONSTRAINT "b2b_order_terms_intercompany_chk";--> statement-breakpoint
ALTER TABLE "commerce"."outbound_delivery_transfer_terms" DROP CONSTRAINT "outbound_delivery_transfer_terms_intercompany_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" DROP CONSTRAINT "supplier_le_enrollments_transfer_markup_chk";