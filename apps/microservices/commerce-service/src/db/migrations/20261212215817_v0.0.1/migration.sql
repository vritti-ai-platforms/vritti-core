ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "order_contact_name" varchar(255);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "order_email" varchar(255);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "order_phone" varchar(255);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "order_address" varchar(500);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "supplier_party_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "order_address_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "order_person_party_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "order_email_party_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "order_email_channel" "commerce"."party_communication_channel" DEFAULT 'EMAIL'::"commerce"."party_communication_channel" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "order_phone_party_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD COLUMN "order_phone_channel" "commerce"."party_communication_channel" DEFAULT 'PHONE'::"commerce"."party_communication_channel" NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."party_communications" ADD CONSTRAINT "uq_party_communications_party_id_channel" UNIQUE("party_id","id","channel");--> statement-breakpoint
ALTER TABLE "commerce"."party_relationships" ADD CONSTRAINT "uq_party_rel_parent_id_child" UNIQUE("parent_party_id","id","child_party_id");--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" ADD CONSTRAINT "uq_suppliers_id_party" UNIQUE("id","party_id");