-- A site's source list rows belong to the site's standard purchasing organization
UPDATE "commerce"."supplier_site_items" AS ssi SET "purchasing_organization_id" = pos."purchasing_organization_id"
FROM "core"."purchasing_organization_sites" AS pos
WHERE pos."site_id" = ssi."site_id" AND pos."is_standard" AND ssi."purchasing_organization_id" IS NULL;
--> statement-breakpoint
-- An enrollment keeps only what differs from its purchasing organization's terms; the approval fields count as one
UPDATE "commerce"."supplier_enrollments" AS e SET
  "payment_term_id" = CASE WHEN e."payment_term_id" IS NOT DISTINCT FROM spo."payment_term_id" THEN NULL ELSE e."payment_term_id" END,
  "purchase_type" = CASE WHEN e."purchase_type" IS NOT DISTINCT FROM spo."purchase_type" THEN NULL ELSE e."purchase_type" END,
  "approval_enabled" = CASE WHEN (e."approval_enabled" IS NOT DISTINCT FROM spo."approval_enabled" AND e."approver_user_ids" IS NOT DISTINCT FROM spo."approver_user_ids" AND e."approval_threshold" IS NOT DISTINCT FROM spo."approval_threshold") THEN NULL ELSE e."approval_enabled" END,
  "approver_user_ids" = CASE WHEN (e."approval_enabled" IS NOT DISTINCT FROM spo."approval_enabled" AND e."approver_user_ids" IS NOT DISTINCT FROM spo."approver_user_ids" AND e."approval_threshold" IS NOT DISTINCT FROM spo."approval_threshold") THEN NULL ELSE e."approver_user_ids" END,
  "approval_threshold" = CASE WHEN (e."approval_enabled" IS NOT DISTINCT FROM spo."approval_enabled" AND e."approver_user_ids" IS NOT DISTINCT FROM spo."approver_user_ids" AND e."approval_threshold" IS NOT DISTINCT FROM spo."approval_threshold") THEN NULL ELSE e."approval_threshold" END,
  "quality_check_enabled" = CASE WHEN e."quality_check_enabled" IS NOT DISTINCT FROM spo."quality_check_enabled" THEN NULL ELSE e."quality_check_enabled" END,
  "price_tolerance_pct" = CASE WHEN e."price_tolerance_pct" IS NOT DISTINCT FROM spo."price_tolerance_pct" THEN NULL ELSE e."price_tolerance_pct" END,
  "qty_tolerance_pct" = CASE WHEN e."qty_tolerance_pct" IS NOT DISTINCT FROM spo."qty_tolerance_pct" THEN NULL ELSE e."qty_tolerance_pct" END,
  "amount_tolerance" = CASE WHEN e."amount_tolerance" IS NOT DISTINCT FROM spo."amount_tolerance" THEN NULL ELSE e."amount_tolerance" END,
  "order_relationship_id" = CASE WHEN e."order_relationship_id" IS NOT DISTINCT FROM spo."order_relationship_id" THEN NULL ELSE e."order_relationship_id" END,
  "order_email_communication_id" = CASE WHEN e."order_email_communication_id" IS NOT DISTINCT FROM spo."order_email_communication_id" THEN NULL ELSE e."order_email_communication_id" END,
  "order_phone_communication_id" = CASE WHEN e."order_phone_communication_id" IS NOT DISTINCT FROM spo."order_phone_communication_id" THEN NULL ELSE e."order_phone_communication_id" END
FROM "commerce"."supplier_purchasing_orgs" AS spo
WHERE spo."supplier_id" = e."supplier_id" AND spo."purchasing_organization_id" = e."purchasing_organization_id";
--> statement-breakpoint
-- An enrollment that now differs in nothing and holds no site-only value is no override
DELETE FROM "commerce"."supplier_enrollments" AS e
WHERE e."is_active"
  AND e."payment_term_id" IS NULL AND e."purchase_type" IS NULL AND e."approval_enabled" IS NULL
  AND e."approver_user_ids" IS NULL AND e."approval_threshold" IS NULL AND e."quality_check_enabled" IS NULL
  AND e."price_tolerance_pct" IS NULL AND e."qty_tolerance_pct" IS NULL AND e."amount_tolerance" IS NULL
  AND e."order_relationship_id" IS NULL AND e."order_email_communication_id" IS NULL
  AND e."order_phone_communication_id" IS NULL AND e."party_tax_registration_id" IS NULL
  AND e."party_bank_account_id" IS NULL AND e."quarantine_location_id" IS NULL;
