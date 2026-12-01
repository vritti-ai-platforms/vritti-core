-- Moves each account's webhook token and dates from its webhook endpoint onto the account itself, the token becoming
-- the account's webhook code. An account that somehow has no endpoint gets a random code.
UPDATE "core"."logistics_provider_accounts" AS a
SET "webhook_code" = e."token",
    "webhook_verified_at" = e."webhook_verified_at",
    "last_webhook_at" = e."last_webhook_at"
FROM "core"."logistics_webhook_endpoints" AS e
WHERE e."id" = a."webhook_endpoint_id";
--> statement-breakpoint
UPDATE "core"."logistics_provider_accounts"
SET "webhook_code" = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
WHERE "webhook_code" IS NULL;
