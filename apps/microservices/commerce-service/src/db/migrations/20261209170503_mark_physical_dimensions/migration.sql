-- Custom SQL migration file, put your code below! --
UPDATE "commerce"."uom_dimensions" SET "is_physical" = true WHERE "code" IN ('weight', 'volume');
