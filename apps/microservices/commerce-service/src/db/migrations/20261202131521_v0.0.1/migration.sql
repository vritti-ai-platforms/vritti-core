ALTER TABLE "commerce"."supplier_legal_entities" RENAME TO "supplier_le_enrollments";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_purchasing_orgs" RENAME TO "supplier_po_enrollments";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" RENAME COLUMN "party_bank_account_id" TO "preferred_bank_account_id";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" RENAME COLUMN "default_payment_method" TO "preferred_payment_method";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" RENAME CONSTRAINT "supplier_purchasing_orgs_default_currency_chk" TO "supplier_po_enrollments_default_currency_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" RENAME CONSTRAINT "supplier_purchasing_orgs_approvers_chk" TO "supplier_po_enrollments_approvers_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" RENAME CONSTRAINT "supplier_purchasing_orgs_tolerances_chk" TO "supplier_po_enrollments_tolerances_chk";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_legal_entities_le" RENAME TO "idx_supplier_le_enrollments_le";--> statement-breakpoint
ALTER INDEX "commerce"."idx_supplier_purchasing_orgs_purchasing_org" RENAME TO "idx_supplier_po_enrollments_purchasing_org";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" RENAME CONSTRAINT "fk_supplier_legal_entities_bank_account" TO "fk_supplier_le_enrollments_preferred_bank_account";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" RENAME CONSTRAINT "fk_supplier_purchasing_orgs_order_relationship" TO "fk_supplier_po_enrollments_order_relationship";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" RENAME CONSTRAINT "fk_supplier_purchasing_orgs_order_email" TO "fk_supplier_po_enrollments_order_email";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" RENAME CONSTRAINT "fk_supplier_purchasing_orgs_order_phone" TO "fk_supplier_po_enrollments_order_phone";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" ALTER COLUMN "preferred_payment_method" SET DATA TYPE varchar(30) USING "preferred_payment_method"::varchar(30);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" RENAME CONSTRAINT "uq_supplier_legal_entities" TO "uq_supplier_le_enrollments";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" RENAME CONSTRAINT "uq_supplier_purchasing_orgs" TO "uq_supplier_po_enrollments";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" ADD CONSTRAINT "supplier_le_enrollments_preferred_payment_chk" CHECK ("preferred_bank_account_id" IS NULL OR "preferred_payment_method" IS NOT NULL);--> statement-breakpoint
DROP TYPE "commerce"."supplier_payment_method";