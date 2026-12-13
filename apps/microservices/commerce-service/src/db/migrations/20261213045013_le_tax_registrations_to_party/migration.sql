-- A legal entity's tax registrations move onto its party, keeping each id (sites name the registration they trade
-- under). Every legal entity holding one must already have its party — run the legal entity party backfill first
DO $$
DECLARE
  missing integer;
BEGIN
  SELECT count(DISTINCT (tr.organization_id, tr.legal_entity_id)) INTO missing
  FROM commerce.tax_registrations tr
  WHERE NOT EXISTS (
    SELECT 1 FROM commerce.parties p
    WHERE p.organization_id = tr.organization_id AND p.legal_entity_id = tr.legal_entity_id
  );
  IF missing > 0 THEN
    RAISE EXCEPTION '% legal entities with tax registrations have no party; run POST /legal-entities/internal/parties/ensure for each organization first', missing;
  END IF;
END
$$;
--> statement-breakpoint
INSERT INTO commerce.party_tax_registrations (
  id, organization_id, party_id, country_code, jurisdiction_id, registration_number, registration_type, is_primary,
  is_active, created_at, updated_at
)
SELECT tr.id, tr.organization_id, p.id, tr.country_code, tr.jurisdiction_id, tr.registration_number,
  tr.registration_type, tr.is_primary, tr.is_active, tr.created_at, tr.updated_at
FROM commerce.tax_registrations tr
JOIN commerce.parties p ON p.organization_id = tr.organization_id AND p.legal_entity_id = tr.legal_entity_id
ON CONFLICT (id) DO NOTHING;
