CREATE TYPE "commerce"."purchase_confirmation" AS ENUM('NONE', 'ORDER_CONFIRMATION', 'INBOUND_DELIVERY');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_invoicing" AS ENUM('SUPPLIER_INVOICE', 'INVOICE_WITH_GOODS', 'SELF_INVOICING');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_ordering" AS ENUM('ORDER_REQUIRED', 'RECEIPT_WITHOUT_ORDER_ALLOWED');--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "confirmation" "commerce"."purchase_confirmation" DEFAULT 'NONE'::"commerce"."purchase_confirmation" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "invoicing" "commerce"."purchase_invoicing" DEFAULT 'SUPPLIER_INVOICE'::"commerce"."purchase_invoicing" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "ordering" "commerce"."purchase_ordering" DEFAULT 'ORDER_REQUIRED'::"commerce"."purchase_ordering" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "confirmation" "commerce"."purchase_confirmation" DEFAULT 'NONE'::"commerce"."purchase_confirmation" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "invoicing" "commerce"."purchase_invoicing" DEFAULT 'SUPPLIER_INVOICE'::"commerce"."purchase_invoicing" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "ordering" "commerce"."purchase_ordering" DEFAULT 'ORDER_REQUIRED'::"commerce"."purchase_ordering" NOT NULL;