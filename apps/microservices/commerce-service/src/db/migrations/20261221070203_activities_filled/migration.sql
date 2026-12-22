-- Moves the purchase activity log into the one activity log, each row about its purchase with the purchase's number and
-- owner (its site and purchasing organization), keeping its id (a uuidv7, so the log stays in time order) and when it
-- happened; actions become '<record type>.<verb>' ('purchase.items_added')
INSERT INTO "commerce"."activities" ("id", "organization_id", "subject_type", "subject_id", "subject_name", "site_id", "purchasing_organization_id", "action", "actor_type", "actor_id", "with_ai", "params", "changes", "created_at")
SELECT a."id", a."organization_id", 'PURCHASE', a."purchase_id", p."purchase_number", p."site_id", p."purchasing_organization_id",
  'purchase.' || lower(a."action"::text), a."actor_type", a."actor_id", a."with_ai", a."params", a."changes", a."created_at"
FROM "commerce"."purchase_activities" a
JOIN "commerce"."purchases" p ON p."id" = a."purchase_id";
