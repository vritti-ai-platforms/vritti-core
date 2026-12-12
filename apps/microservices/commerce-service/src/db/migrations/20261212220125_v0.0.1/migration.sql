ALTER TABLE "commerce"."supplier_po_enrollments" DROP CONSTRAINT "fk_supplier_po_enrollments_order_relationship";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" DROP CONSTRAINT "fk_supplier_po_enrollments_order_email";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" DROP CONSTRAINT "fk_supplier_po_enrollments_order_phone";--> statement-breakpoint
ALTER TABLE "commerce"."party_functions" DROP CONSTRAINT "party_functions_target_chk";--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ALTER COLUMN "supplier_party_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "fk_supplier_po_enrollments_supplier_party" FOREIGN KEY ("supplier_id","supplier_party_id") REFERENCES "commerce"."suppliers"("id","party_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_order_picks_chk" CHECK (("order_relationship_id" IS NULL) = ("order_person_party_id" IS NULL)
        AND ("order_email_communication_id" IS NULL) = ("order_email_party_id" IS NULL)
        AND ("order_phone_communication_id" IS NULL) = ("order_phone_party_id" IS NULL));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_order_owners_chk" CHECK (("order_email_party_id" IS NULL OR "order_email_party_id" = "supplier_party_id" OR "order_email_party_id" = "order_person_party_id")
        AND ("order_phone_party_id" IS NULL OR "order_phone_party_id" = "supplier_party_id" OR "order_phone_party_id" = "order_person_party_id"));--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_order_channels_chk" CHECK ("order_email_channel" = 'EMAIL' AND "order_phone_channel" = 'PHONE');