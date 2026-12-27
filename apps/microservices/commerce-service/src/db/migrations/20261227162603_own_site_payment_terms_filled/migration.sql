-- One of our own sites takes the payment term the companies it sells to agreed on, where they all agreed the same one
UPDATE "commerce"."supplier_po_enrollments" AS enrollment
SET "payment_term_id" = agreed."payment_term_id"
FROM (
  SELECT le."supplier_id", (array_agg(le."default_payment_term_id"))[1] AS "payment_term_id"
  FROM "commerce"."supplier_le_enrollments" AS le
  INNER JOIN "commerce"."suppliers" AS supplier ON supplier."id" = le."supplier_id"
  INNER JOIN "commerce"."parties" AS party ON party."id" = supplier."party_id"
  WHERE supplier."supplying_site_id" IS NOT NULL
    AND le."legal_entity_id" IS DISTINCT FROM party."legal_entity_id"
  GROUP BY le."supplier_id"
  HAVING count(DISTINCT le."default_payment_term_id") = 1
) AS agreed
WHERE agreed."supplier_id" = enrollment."supplier_id" AND enrollment."payment_term_id" IS NULL;
--> statement-breakpoint
-- Any left has no agreed term or several: it is named for a person to decide, never guessed
DO $$
DECLARE undecided text;
BEGIN
  SELECT string_agg(supplier."code", ', ') INTO undecided
  FROM "commerce"."supplier_po_enrollments" AS enrollment
  INNER JOIN "commerce"."suppliers" AS supplier ON supplier."id" = enrollment."supplier_id"
  WHERE enrollment."payment_term_id" IS NULL;
  IF undecided IS NOT NULL THEN
    RAISE EXCEPTION 'Set a payment term on the buying terms of these suppliers first: %', undecided;
  END IF;
END $$;
--> statement-breakpoint
-- An order to a site of another of our companies carries its term from the start
UPDATE "commerce"."purchase_orders" AS po
SET "payment_term_id" = enrollment."payment_term_id"
FROM "commerce"."supplier_po_enrollments" AS enrollment
INNER JOIN "commerce"."suppliers" AS supplier ON supplier."id" = enrollment."supplier_id"
INNER JOIN "commerce"."parties" AS party ON party."id" = supplier."party_id"
WHERE enrollment."supplier_id" = po."supplier_id"
  AND enrollment."purchasing_organization_id" = po."purchasing_organization_id"
  AND po."supplying_site_id" IS NOT NULL
  AND po."payment_term_id" IS NULL
  AND po."legal_entity_id" IS DISTINCT FROM party."legal_entity_id";
