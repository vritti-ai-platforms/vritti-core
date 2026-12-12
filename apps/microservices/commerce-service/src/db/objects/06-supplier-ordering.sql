-- Keeps a purchasing org's ordering picks on supplier_po_enrollments pointing at the supplier's own pool, whoever writes:
--   * the order address is one of the supplier company's addresses;
--   * the order contact is a contact link of the supplier company, and order_person_party_id the person it is to;
--   * the order email / phone is a communication on that channel owned by order_email_party_id / order_phone_party_id,
--     which the table's checks hold to the supplier company or the order person.
-- Removing what a pick names clears just that pick: deleting an address, a contact link or a communication sets only
-- the pick's own columns NULL (ON DELETE SET NULL (columns)), leaving supplier_party_id and the channel columns as
-- they are. Removing the order person (their contact link) would leave an email or phone of theirs picked with nobody
-- to own it, failing supplier_po_enrollments_order_owners_chk and blocking the removal, so a BEFORE UPDATE trigger
-- clears an email or phone pick owned by the old person whenever order_person_party_id changes (to NULL or another
-- person) — a pick the same statement points at the new person is kept. The services validate every pick first; this
-- is the backstop.
--
-- Lives here because Drizzle Kit can write neither a column-list ON DELETE SET NULL nor a trigger. Replayed on every
-- deploy (idempotent).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_supplier_po_enrollments_order_address'
      AND conrelid = 'commerce.supplier_po_enrollments'::regclass
  ) THEN
    ALTER TABLE commerce.supplier_po_enrollments
      ADD CONSTRAINT fk_supplier_po_enrollments_order_address
      FOREIGN KEY (supplier_party_id, order_address_id)
      REFERENCES commerce.party_addresses (party_id, id)
      ON DELETE SET NULL (order_address_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_supplier_po_enrollments_order_person'
      AND conrelid = 'commerce.supplier_po_enrollments'::regclass
  ) THEN
    ALTER TABLE commerce.supplier_po_enrollments
      ADD CONSTRAINT fk_supplier_po_enrollments_order_person
      FOREIGN KEY (supplier_party_id, order_relationship_id, order_person_party_id)
      REFERENCES commerce.party_relationships (parent_party_id, id, child_party_id)
      ON DELETE SET NULL (order_relationship_id, order_person_party_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_supplier_po_enrollments_order_email_owner'
      AND conrelid = 'commerce.supplier_po_enrollments'::regclass
  ) THEN
    ALTER TABLE commerce.supplier_po_enrollments
      ADD CONSTRAINT fk_supplier_po_enrollments_order_email_owner
      FOREIGN KEY (order_email_party_id, order_email_communication_id, order_email_channel)
      REFERENCES commerce.party_communications (party_id, id, channel)
      ON DELETE SET NULL (order_email_party_id, order_email_communication_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_supplier_po_enrollments_order_phone_owner'
      AND conrelid = 'commerce.supplier_po_enrollments'::regclass
  ) THEN
    ALTER TABLE commerce.supplier_po_enrollments
      ADD CONSTRAINT fk_supplier_po_enrollments_order_phone_owner
      FOREIGN KEY (order_phone_party_id, order_phone_communication_id, order_phone_channel)
      REFERENCES commerce.party_communications (party_id, id, channel)
      ON DELETE SET NULL (order_phone_party_id, order_phone_communication_id);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION commerce.clear_supplier_order_person_picks() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, commerce
AS $$
BEGIN
  IF NEW.order_email_party_id = OLD.order_person_party_id THEN
    NEW.order_email_party_id := NULL;
    NEW.order_email_communication_id := NULL;
  END IF;
  IF NEW.order_phone_party_id = OLD.order_person_party_id THEN
    NEW.order_phone_party_id := NULL;
    NEW.order_phone_communication_id := NULL;
  END IF;
  RETURN NEW;
END
$$;

DROP TRIGGER IF EXISTS trg_supplier_po_enrollments_order_person ON commerce.supplier_po_enrollments;
CREATE TRIGGER trg_supplier_po_enrollments_order_person
BEFORE UPDATE ON commerce.supplier_po_enrollments
FOR EACH ROW
WHEN (OLD.order_person_party_id IS NOT NULL AND OLD.order_person_party_id IS DISTINCT FROM NEW.order_person_party_id)
EXECUTE FUNCTION commerce.clear_supplier_order_person_picks();
