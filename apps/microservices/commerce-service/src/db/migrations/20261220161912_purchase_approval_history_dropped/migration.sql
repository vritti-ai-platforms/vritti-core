DROP POLICY "org_isolation" ON "commerce"."purchase_approval_changes";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."purchase_approval_changes";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."purchase_approval_changes";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."purchase_approval_changes";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."purchase_approval_changes";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."purchase_quotation_changes";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."purchase_quotation_changes";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."purchase_quotation_changes";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."purchase_quotation_changes";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."purchase_quotation_changes";--> statement-breakpoint
DROP TABLE "commerce"."purchase_approval_changes";--> statement-breakpoint
DROP TABLE "commerce"."purchase_quotation_changes";--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ADD CONSTRAINT "purchases_rejection_reason_chk" CHECK (("approval_status" = 'REJECTED') = ("rejection_reason" is not null));--> statement-breakpoint
DROP TYPE "commerce"."purchase_approval_change_type";--> statement-breakpoint
DROP TYPE "commerce"."purchase_quotation_change_type";