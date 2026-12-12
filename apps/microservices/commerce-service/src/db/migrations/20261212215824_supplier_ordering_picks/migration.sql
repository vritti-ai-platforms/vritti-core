-- Moves the choice of whom and where a purchasing org orders through from party functions (ORDER on a contact,
-- ORDERING on emails, phones and addresses) onto the purchasing org's supplier record, then drops those functions.

-- Every record names its supplier's party
UPDATE commerce.supplier_po_enrollments e
SET supplier_party_id = s.party_id
FROM commerce.suppliers s
WHERE s.id = e.supplier_id;
--> statement-breakpoint

-- The order address starts as the supplier company's primary active ORDERING address
UPDATE commerce.supplier_po_enrollments e
SET order_address_id = pf.party_address_id
FROM commerce.party_functions pf
JOIN commerce.party_addresses pa ON pa.id = pf.party_address_id
WHERE e.order_address_id IS NULL
  AND pf.party_id = e.supplier_party_id
  AND pf.function = 'ORDERING'
  AND pf.is_primary
  AND pa.is_active;
--> statement-breakpoint

-- A pick that is not the supplier company's own is dropped
UPDATE commerce.supplier_po_enrollments e
SET order_relationship_id = NULL
WHERE e.order_relationship_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM commerce.party_relationships r
    WHERE r.id = e.order_relationship_id AND r.parent_party_id = e.supplier_party_id
  );
--> statement-breakpoint

UPDATE commerce.supplier_po_enrollments e
SET order_email_communication_id = NULL
WHERE e.order_email_communication_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM commerce.party_communications c
    WHERE c.id = e.order_email_communication_id AND c.party_id = e.supplier_party_id AND c.channel = 'EMAIL'
  );
--> statement-breakpoint

UPDATE commerce.supplier_po_enrollments e
SET order_phone_communication_id = NULL
WHERE e.order_phone_communication_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM commerce.party_communications c
    WHERE c.id = e.order_phone_communication_id AND c.party_id = e.supplier_party_id AND c.channel = 'PHONE'
  );
--> statement-breakpoint

UPDATE commerce.supplier_po_enrollments e
SET order_address_id = NULL
WHERE e.order_address_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM commerce.party_addresses a
    WHERE a.id = e.order_address_id AND a.party_id = e.supplier_party_id
  );
--> statement-breakpoint

-- Each remaining pick names its owner: the person a contact link is to, the party an email or phone belongs to
UPDATE commerce.supplier_po_enrollments e
SET order_person_party_id = r.child_party_id
FROM commerce.party_relationships r
WHERE r.id = e.order_relationship_id;
--> statement-breakpoint

UPDATE commerce.supplier_po_enrollments e
SET order_email_party_id = c.party_id
FROM commerce.party_communications c
WHERE c.id = e.order_email_communication_id;
--> statement-breakpoint

UPDATE commerce.supplier_po_enrollments e
SET order_phone_party_id = c.party_id
FROM commerce.party_communications c
WHERE c.id = e.order_phone_communication_id;
--> statement-breakpoint

DELETE FROM commerce.party_functions WHERE function IN ('ORDER', 'ORDERING');
