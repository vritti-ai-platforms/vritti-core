-- Gives every existing organization the "General" division each new organization is created with
INSERT INTO "core"."divisions" ("organization_id", "name", "code", "sort_order")
SELECT o."id", 'General', 'general', 1
FROM "core"."organizations" o
ON CONFLICT ("organization_id", "code") DO NOTHING;
