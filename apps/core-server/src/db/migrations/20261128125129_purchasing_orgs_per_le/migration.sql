INSERT INTO "core"."purchasing_organizations" ("organization_id", "name", "code", "currency_code", "sort_order")
SELECT le."organization_id", le."name" || ' Purchasing', le."code", le."currency_code", le."sort_order"
FROM "core"."legal_entities" AS le
WHERE NOT EXISTS (
  SELECT 1 FROM "core"."purchasing_organizations" AS po
  WHERE po."organization_id" = le."organization_id" AND po."code" = le."code"
);--> statement-breakpoint
INSERT INTO "core"."purchasing_organization_sites" ("organization_id", "purchasing_organization_id", "site_id", "is_standard")
SELECT s."organization_id", po."id", s."id", true
FROM "core"."sites" AS s
JOIN "core"."legal_entities" AS le ON le."id" = s."legal_entity_id"
JOIN "core"."purchasing_organizations" AS po ON po."organization_id" = le."organization_id" AND po."code" = le."code"
WHERE NOT EXISTS (
  SELECT 1 FROM "core"."purchasing_organization_sites" AS pos WHERE pos."site_id" = s."id" AND pos."is_standard"
);
