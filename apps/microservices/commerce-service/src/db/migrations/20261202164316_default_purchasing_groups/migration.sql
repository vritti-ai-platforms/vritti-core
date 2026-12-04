-- Custom SQL migration file, put your code below! --
-- Every organization gets a default purchasing group, General Purchasing; an organization that already has a group
-- coded "general" has that one marked default instead
INSERT INTO "commerce"."purchasing_groups" ("organization_id", "code", "name", "is_default")
SELECT o."id", 'general', 'General Purchasing', true
FROM "core"."organizations" o
WHERE NOT EXISTS (
  SELECT 1 FROM "commerce"."purchasing_groups" g WHERE g."organization_id" = o."id" AND g."is_default"
)
ON CONFLICT ("organization_id", "code") DO UPDATE SET "is_default" = true;
--> statement-breakpoint
-- Items at sites without a desk go to their organization's default group
UPDATE "commerce"."inventory_item_sites" s
SET "purchasing_group_id" = g."id"
FROM "commerce"."purchasing_groups" g
WHERE s."purchasing_group_id" IS NULL AND g."organization_id" = s."organization_id" AND g."is_default";
--> statement-breakpoint
-- Purchase lines without a desk take their purchase's group, which governed them until now
UPDATE "commerce"."purchase_items" pi
SET "purchasing_group_id" = p."purchasing_group_id"
FROM "commerce"."purchases" p
WHERE pi."purchasing_group_id" IS NULL AND p."id" = pi."purchase_id" AND p."purchasing_group_id" IS NOT NULL;
--> statement-breakpoint
-- Then the desk of the item at the line's site
UPDATE "commerce"."purchase_items" pi
SET "purchasing_group_id" = s."purchasing_group_id"
FROM "commerce"."inventory_item_sites" s
WHERE pi."purchasing_group_id" IS NULL AND s."inventory_item_id" = pi."inventory_item_id" AND s."site_id" = pi."site_id";
--> statement-breakpoint
-- Then their organization's default group
UPDATE "commerce"."purchase_items" pi
SET "purchasing_group_id" = g."id"
FROM "commerce"."purchasing_groups" g
WHERE pi."purchasing_group_id" IS NULL AND g."organization_id" = pi."organization_id" AND g."is_default";
--> statement-breakpoint
-- Purchase orders without a desk go to their organization's default group
UPDATE "commerce"."purchase_orders" po
SET "purchasing_group_id" = g."id"
FROM "commerce"."purchasing_groups" g
WHERE po."purchasing_group_id" IS NULL AND g."organization_id" = po."organization_id" AND g."is_default";
