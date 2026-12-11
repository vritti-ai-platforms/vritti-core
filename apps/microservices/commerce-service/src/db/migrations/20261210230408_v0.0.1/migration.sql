UPDATE "commerce"."inventory_item_sourcing_rules" AS r
SET "supplier_id" = si."supplier_id"
FROM "commerce"."supplier_items" AS si
WHERE si."id" = r."supplier_item_id";--> statement-breakpoint
DELETE FROM "commerce"."inventory_item_sourcing_rules" AS r
USING (
  SELECT "id",
    row_number() OVER (
      PARTITION BY "inventory_item_id", "site_id", "supplier_id"
      ORDER BY "is_blocked" DESC, "is_preferred" DESC, "created_at", "id"
    ) AS "rank"
  FROM "commerce"."inventory_item_sourcing_rules"
) AS ranked
WHERE ranked."id" = r."id" AND ranked."rank" > 1;
