-- Moves the approval and quotation history into the purchase activity log, keeping each row's id (a uuidv7, so the log
-- stays in time order) and when it happened; a row with no user behind it is left out
INSERT INTO "commerce"."purchase_activities" ("id", "organization_id", "purchase_id", "action", "actor_type", "actor_id", "params", "changes", "created_at")
SELECT c."id", c."organization_id", c."purchase_id", c."type"::text::"commerce"."purchase_activity_action", 'USER', c."changed_by",
  CASE WHEN c."type" = 'REJECTED' THEN jsonb_build_object('reason', c."reason") ELSE '{}'::jsonb END,
  '[]'::jsonb, c."created_at"
FROM "commerce"."purchase_approval_changes" c
WHERE c."changed_by" IS NOT NULL;
--> statement-breakpoint
INSERT INTO "commerce"."purchase_activities" ("id", "organization_id", "purchase_id", "action", "actor_type", "actor_id", "params", "changes", "created_at")
SELECT c."id", c."organization_id", c."purchase_id",
  CASE c."type"
    WHEN 'ENABLED' THEN 'QUOTATIONS_REQUIRED'
    WHEN 'DISABLED' THEN 'QUOTATIONS_NOT_REQUIRED'
    ELSE 'MIN_QUOTATIONS_CHANGED'
  END::"commerce"."purchase_activity_action",
  'USER', c."changed_by",
  CASE c."type"
    WHEN 'ENABLED' THEN jsonb_build_object('minQuotations', c."to_min_quotations")
    ELSE jsonb_build_object('reason', c."reason")
  END,
  CASE WHEN c."type" = 'MINIMUM_CHANGED'
    THEN jsonb_build_array(jsonb_build_object('field', 'minQuotations', 'from', c."from_min_quotations", 'to', c."to_min_quotations"))
    ELSE '[]'::jsonb
  END,
  c."created_at"
FROM "commerce"."purchase_quotation_changes" c
WHERE c."changed_by" IS NOT NULL AND (c."type" <> 'DISABLED' OR c."reason" IS NOT NULL);
--> statement-breakpoint
-- A rejected purchase keeps why it was last rejected on itself
UPDATE "commerce"."purchases" p
SET "rejection_reason" = (
  SELECT c."reason" FROM "commerce"."purchase_approval_changes" c
  WHERE c."purchase_id" = p."id" AND c."type" = 'REJECTED'
  ORDER BY c."created_at" DESC LIMIT 1
)
WHERE p."approval_status" = 'REJECTED';
