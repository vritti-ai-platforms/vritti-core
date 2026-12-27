ALTER TABLE "commerce"."purchase_orders" DROP COLUMN "purchase_type";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" DROP COLUMN "purchase_type";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" DROP COLUMN "confirmation_required";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ALTER COLUMN "payment_term_id" SET NOT NULL;--> statement-breakpoint
DROP TYPE "commerce"."purchase_type";