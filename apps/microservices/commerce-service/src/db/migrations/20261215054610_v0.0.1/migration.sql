ALTER TYPE "commerce"."purchase_type" ADD VALUE 'STOCK_TRANSFER';--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" ADD COLUMN "supplying_site_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ALTER COLUMN "payment_term_id" DROP NOT NULL;--> statement-breakpoint
DROP INDEX "commerce"."uq_suppliers_org_party";--> statement-breakpoint
CREATE UNIQUE INDEX "uq_suppliers_org_party" ON "commerce"."suppliers" ("organization_id","party_id") WHERE "supplying_site_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_suppliers_org_supplying_site" ON "commerce"."suppliers" ("organization_id","supplying_site_id") WHERE "supplying_site_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_payment_term_chk" CHECK (("payment_term_id" IS NULL) = ("purchase_type"::text = 'STOCK_TRANSFER'));