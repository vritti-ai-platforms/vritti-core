DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "commerce"."purchase_items" AS "item"
    JOIN "commerce"."purchases" AS "purchase" ON "purchase"."id" = "item"."purchase_id"
    WHERE "purchase"."site_id" IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'A purchase raised by a site has items; delete it by hand after checking it is not needed';
  END IF;
END $$;
--> statement-breakpoint
DELETE FROM "commerce"."purchases" WHERE "site_id" IS NOT NULL;
