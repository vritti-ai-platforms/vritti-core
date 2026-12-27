-- Each order line takes the confirmation and invoicing its order was made with
UPDATE "commerce"."purchase_order_items" AS line
SET "confirmation" = po."confirmation", "invoicing" = po."invoicing"
FROM "commerce"."purchase_orders" AS po
WHERE po."id" = line."purchase_order_id";
--> statement-breakpoint
-- No invoice is ever entered for one of our own sites, so a legal entity keeps no default payment term for it
UPDATE "commerce"."supplier_le_enrollments" AS enrollment
SET "default_payment_term_id" = NULL
FROM "commerce"."suppliers" AS supplier
WHERE supplier."id" = enrollment."supplier_id" AND supplier."supplying_site_id" IS NOT NULL;
