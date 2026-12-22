-- Every allocation of a released purchase item takes the item's release
UPDATE "commerce"."purchase_item_allocations" AS "allocation"
SET "released_at" = "item"."released_at", "released_by" = "item"."released_by"
FROM "commerce"."purchase_items" AS "item"
WHERE "item"."id" = "allocation"."purchase_item_id" AND "item"."released_at" IS NOT NULL;
