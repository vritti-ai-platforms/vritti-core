-- Every legal entity on apw1 starts its fiscal year in April (core legal_entities.fiscal_year_start = 4, checked
-- 2026-12-19); core sends the month with each party ensure from now on
UPDATE "commerce"."parties" SET "fiscal_year_start_month" = 4 WHERE "legal_entity_id" IS NOT NULL;
