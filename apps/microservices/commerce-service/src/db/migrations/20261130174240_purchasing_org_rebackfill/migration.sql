-- Rows the apps wrote since purchasing_org_backfill ran: the same steps again, each skipping what is already set
-- Each LE's purchasing organization (created per LE by core's purchasing_orgs_per_le migration, same code as the LE)
CREATE TEMPORARY TABLE "le_purchasing_orgs" ON COMMIT DROP AS
SELECT le."id" AS "legal_entity_id", po."id" AS "purchasing_organization_id"
FROM "core"."legal_entities" AS le
JOIN "core"."purchasing_organizations" AS po ON po."organization_id" = le."organization_id" AND po."code" = le."code";
--> statement-breakpoint
-- Each site's standard purchasing organization
CREATE TEMPORARY TABLE "site_purchasing_orgs" ON COMMIT DROP AS
SELECT pos."site_id", pos."purchasing_organization_id"
FROM "core"."purchasing_organization_sites" AS pos
WHERE pos."is_standard";
--> statement-breakpoint
-- A supplier's LE data, from the supplier
INSERT INTO "commerce"."supplier_legal_entities"
  ("organization_id", "legal_entity_id", "supplier_id", "default_payment_term_id", "payment_blocked", "is_active")
SELECT s."organization_id", s."legal_entity_id", s."id", s."default_payment_term_id", s."payment_blocked", s."is_active"
FROM "commerce"."suppliers" AS s
ON CONFLICT ("supplier_id", "legal_entity_id") DO NOTHING;
--> statement-breakpoint
-- A supplier's buying terms in its LE's purchasing organization: its currencies, and the terms of its warehouse
-- enrollment, else its earliest enrollment, else the supplier's defaults
INSERT INTO "commerce"."supplier_purchasing_orgs" (
  "organization_id", "purchasing_organization_id", "supplier_id", "currency_code", "currency_codes", "payment_term_id",
  "purchase_type", "approval_enabled", "approver_user_ids", "approval_threshold", "quality_check_enabled",
  "price_tolerance_pct", "qty_tolerance_pct", "amount_tolerance", "order_relationship_id",
  "order_email_communication_id", "order_phone_communication_id", "purchasing_blocked", "is_active"
)
SELECT
  s."organization_id", lpo."purchasing_organization_id", s."id", s."currency_code", s."currency_codes",
  coalesce(rep."payment_term_id", s."default_payment_term_id"),
  coalesce(rep."purchase_type", 'STANDARD'), coalesce(rep."approval_enabled", false),
  coalesce(rep."approver_user_ids", '{}'::uuid[]), rep."approval_threshold", coalesce(rep."quality_check_enabled", false),
  coalesce(rep."price_tolerance_pct", 0), coalesce(rep."qty_tolerance_pct", 0), coalesce(rep."amount_tolerance", 0),
  rep."order_relationship_id", rep."order_email_communication_id", rep."order_phone_communication_id",
  s."purchasing_blocked", s."is_active"
FROM "commerce"."suppliers" AS s
JOIN "le_purchasing_orgs" AS lpo ON lpo."legal_entity_id" = s."legal_entity_id"
LEFT JOIN (
  SELECT DISTINCT ON (e."supplier_id") e.*
  FROM "commerce"."supplier_enrollments" AS e
  JOIN "core"."sites" AS cs ON cs."id" = e."site_id"
  ORDER BY e."supplier_id", (cs."type" = 'WAREHOUSE') DESC, e."created_at"
) AS rep ON rep."supplier_id" = s."id"
ON CONFLICT ("supplier_id", "purchasing_organization_id") DO NOTHING;
--> statement-breakpoint
UPDATE "commerce"."supplier_enrollments" AS e SET "purchasing_organization_id" = spo."purchasing_organization_id"
FROM "site_purchasing_orgs" AS spo
WHERE spo."site_id" = e."site_id" AND e."purchasing_organization_id" IS NULL;
--> statement-breakpoint
-- Prices: a site's row goes to the site's standard purchasing org, an LE row to the LE's
UPDATE "commerce"."supplier_item_prices" AS p SET "purchasing_organization_id" = coalesce(
  (SELECT spo."purchasing_organization_id" FROM "site_purchasing_orgs" AS spo WHERE spo."site_id" = p."site_id"),
  (SELECT lpo."purchasing_organization_id" FROM "le_purchasing_orgs" AS lpo WHERE lpo."legal_entity_id" = p."legal_entity_id")
)
WHERE p."purchasing_organization_id" IS NULL;
--> statement-breakpoint
UPDATE "commerce"."supplier_quotations" AS q SET "purchasing_organization_id" = coalesce(
  (SELECT spo."purchasing_organization_id" FROM "site_purchasing_orgs" AS spo WHERE spo."site_id" = q."site_id"),
  (SELECT lpo."purchasing_organization_id" FROM "le_purchasing_orgs" AS lpo WHERE lpo."legal_entity_id" = q."legal_entity_id")
)
WHERE q."purchasing_organization_id" IS NULL;
--> statement-breakpoint
UPDATE "commerce"."supplier_quotation_sites" AS qs SET "purchasing_organization_id" = coalesce(
  (SELECT spo."purchasing_organization_id" FROM "site_purchasing_orgs" AS spo WHERE spo."site_id" = qs."site_id"),
  (SELECT lpo."purchasing_organization_id" FROM "le_purchasing_orgs" AS lpo WHERE lpo."legal_entity_id" = qs."legal_entity_id")
)
WHERE qs."purchasing_organization_id" IS NULL;
--> statement-breakpoint
-- Purchases and POs: the site's standard purchasing org; each purchase item is for its purchase's site
UPDATE "commerce"."purchases" AS pu SET "purchasing_organization_id" = spo."purchasing_organization_id"
FROM "site_purchasing_orgs" AS spo
WHERE spo."site_id" = pu."site_id" AND pu."purchasing_organization_id" IS NULL;
--> statement-breakpoint
UPDATE "commerce"."purchase_items" AS pi SET "site_id" = pu."site_id"
FROM "commerce"."purchases" AS pu
WHERE pu."id" = pi."purchase_id" AND pi."site_id" IS NULL;
--> statement-breakpoint
UPDATE "commerce"."purchase_orders" AS po SET "purchasing_organization_id" = spo."purchasing_organization_id"
FROM "site_purchasing_orgs" AS spo
WHERE spo."site_id" = po."site_id" AND po."purchasing_organization_id" IS NULL;
