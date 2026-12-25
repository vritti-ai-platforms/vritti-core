-- Gives every existing organization the "Intercompany" channel each new organization is created with
INSERT INTO "core"."distribution_channels" ("organization_id", "name", "code", "sort_order")
SELECT o."id", 'Intercompany', 'intercompany', 1
FROM "core"."organizations" o
ON CONFLICT ("organization_id", "code") DO NOTHING;
--> statement-breakpoint
-- Every sales organization sells through its organization's "Intercompany" channel, as each new one does
INSERT INTO "core"."sales_organization_channels" ("organization_id", "sales_organization_id", "distribution_channel_id")
SELECT so."organization_id", so."id", dc."id"
FROM "core"."sales_organizations" so
JOIN "core"."distribution_channels" dc ON dc."organization_id" = so."organization_id" AND dc."code" = 'intercompany'
ON CONFLICT ("sales_organization_id", "distribution_channel_id") DO NOTHING;
--> statement-breakpoint
-- And sells its organization's "General" division
INSERT INTO "core"."sales_organization_divisions" ("organization_id", "sales_organization_id", "division_id")
SELECT so."organization_id", so."id", d."id"
FROM "core"."sales_organizations" so
JOIN "core"."divisions" d ON d."organization_id" = so."organization_id" AND d."code" = 'general'
ON CONFLICT ("sales_organization_id", "division_id") DO NOTHING;
--> statement-breakpoint
-- Each sales organization gets the "Intercompany · General" sales area
INSERT INTO "core"."sales_areas" ("organization_id", "sales_organization_id", "legal_entity_id", "distribution_channel_id", "division_id")
SELECT so."organization_id", so."id", so."legal_entity_id", dc."id", d."id"
FROM "core"."sales_organizations" so
JOIN "core"."distribution_channels" dc ON dc."organization_id" = so."organization_id" AND dc."code" = 'intercompany'
JOIN "core"."divisions" d ON d."organization_id" = so."organization_id" AND d."code" = 'general'
ON CONFLICT ("sales_organization_id", "distribution_channel_id", "division_id") DO NOTHING;
--> statement-breakpoint
-- A site billing through a sales organization now bills through that sales organization's "Intercompany · General"
-- sales area
UPDATE "core"."sites" s
SET "billing_sales_area_id" = sa."id"
FROM "core"."sales_areas" sa
JOIN "core"."distribution_channels" dc ON dc."id" = sa."distribution_channel_id" AND dc."code" = 'intercompany'
JOIN "core"."divisions" d ON d."id" = sa."division_id" AND d."code" = 'general'
WHERE sa."sales_organization_id" = s."billing_sales_organization_id";
