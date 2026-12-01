-- Gives every existing logistics provider account a webhook endpoint carrying the token and the webhook dates the
-- account held. Two accounts whose labels differ only by case or outer spaces keep an endpoint each: the later one's
-- key gets a number.
WITH numbered AS (
  SELECT a.*, row_number() OVER (
    PARTITION BY a."organization_id", a."provider_code", a."mode", lower(btrim(a."label"))
    ORDER BY a."created_at", a."id"
  ) AS rn
  FROM "core"."logistics_provider_accounts" AS a
  WHERE a."webhook_endpoint_id" IS NULL
), inserted AS (
  INSERT INTO "core"."logistics_webhook_endpoints"
    ("organization_id", "provider_code", "mode", "label", "label_key", "token", "webhook_verified_at", "last_webhook_at")
  SELECT n."organization_id", n."provider_code", n."mode", n."label",
    CASE WHEN n.rn = 1 THEN lower(btrim(n."label")) ELSE left(lower(btrim(n."label")), 90) || ' #' || n.rn END,
    n."webhook_token", n."webhook_verified_at", n."last_webhook_at"
  FROM numbered AS n
  RETURNING "id", "organization_id", "provider_code", "label"
)
UPDATE "core"."logistics_provider_accounts" AS a
SET "webhook_endpoint_id" = i."id"
FROM inserted AS i
WHERE a."organization_id" = i."organization_id" AND a."provider_code" = i."provider_code" AND a."label" = i."label";
