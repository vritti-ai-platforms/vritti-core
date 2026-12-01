-- Each site's purchasing rules belong to the site's standard purchasing organization
UPDATE "commerce"."site_purchasing_settings" s
SET "purchasing_organization_id" = pos."purchasing_organization_id"
FROM "core"."purchasing_organization_sites" pos
WHERE pos."site_id" = s."site_id" AND pos."is_standard" AND s."purchasing_organization_id" IS NULL;
