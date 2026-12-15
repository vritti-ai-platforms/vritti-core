-- Keeps internal suppliers — one of our sites supplying others (suppliers.supplying_site_id set) — what they are, whoever
-- writes:
--   * an internal supplier's site never changes once it is created (an outside supplier never becomes one, nor the
--     other way round);
--   * an internal supplier's party is a legal entity's party (parties.legal_entity_id set), and stays one;
--   * an internal supplier's purchasing-org records are all STOCK_TRANSFER, and only an internal supplier's are;
--   * an internal supplier has no supplier items: it offers whatever its site carries.
--
-- The site change is refused at once; the other checks run when the transaction commits, on the rows as they stand then.
-- The services refuse each of these with a clear message first; this is the backstop for any other writer.
--
-- Lives here because Drizzle Kit has no trigger API. Replayed in filename order on every deploy by
-- runMigrationsAndGrants, so a dropped trigger heals itself.

CREATE OR REPLACE FUNCTION commerce.keep_supplier_supplying_site() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, commerce
AS $$
BEGIN
  RAISE EXCEPTION 'Supplier % cannot change the site it supplies from', OLD.code
    USING ERRCODE = 'check_violation';
END
$$;

DROP TRIGGER IF EXISTS trg_suppliers_keep_supplying_site ON commerce.suppliers;
CREATE TRIGGER trg_suppliers_keep_supplying_site
BEFORE UPDATE OF supplying_site_id ON commerce.suppliers
FOR EACH ROW
WHEN (OLD.supplying_site_id IS DISTINCT FROM NEW.supplying_site_id)
EXECUTE FUNCTION commerce.keep_supplier_supplying_site();

CREATE OR REPLACE FUNCTION commerce.check_internal_supplier() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  supplier record;
BEGIN
  SELECT s.id, s.code, s.party_id, s.supplying_site_id INTO supplier FROM commerce.suppliers s WHERE s.id = NEW.id;
  IF NOT FOUND OR supplier.supplying_site_id IS NULL THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM commerce.parties p WHERE p.id = supplier.party_id AND p.legal_entity_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Internal supplier % must be a legal entity''s party', supplier.code
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_suppliers_check_internal ON commerce.suppliers;
CREATE CONSTRAINT TRIGGER trg_suppliers_check_internal
AFTER INSERT OR UPDATE OF party_id, supplying_site_id ON commerce.suppliers
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_internal_supplier();

CREATE OR REPLACE FUNCTION commerce.check_internal_supplier_party() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  supplier_code text;
BEGIN
  SELECT s.code INTO supplier_code
  FROM commerce.suppliers s
  JOIN commerce.parties p ON p.id = s.party_id
  WHERE s.party_id = NEW.id AND s.supplying_site_id IS NOT NULL AND p.legal_entity_id IS NULL
  LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Party % is internal supplier %, so it stays a legal entity''s party', NEW.id, supplier_code
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_parties_check_internal_supplier ON commerce.parties;
CREATE CONSTRAINT TRIGGER trg_parties_check_internal_supplier
AFTER UPDATE OF legal_entity_id ON commerce.parties
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_internal_supplier_party();

CREATE OR REPLACE FUNCTION commerce.check_supplier_po_enrollment_transfer() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  enrollment record;
BEGIN
  SELECT e.id, e.purchase_type::text AS purchase_type, s.code, s.supplying_site_id IS NOT NULL AS is_internal
  INTO enrollment
  FROM commerce.supplier_po_enrollments e
  JOIN commerce.suppliers s ON s.id = e.supplier_id
  WHERE e.id = NEW.id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF enrollment.is_internal AND enrollment.purchase_type <> 'STOCK_TRANSFER' THEN
    RAISE EXCEPTION 'Internal supplier % is supplied by stock transfer in every purchasing organization', enrollment.code
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT enrollment.is_internal AND enrollment.purchase_type = 'STOCK_TRANSFER' THEN
    RAISE EXCEPTION 'Supplier % is not one of our sites, so it cannot supply by stock transfer', enrollment.code
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_supplier_po_enrollments_check_transfer ON commerce.supplier_po_enrollments;
CREATE CONSTRAINT TRIGGER trg_supplier_po_enrollments_check_transfer
AFTER INSERT OR UPDATE OF supplier_id, purchase_type ON commerce.supplier_po_enrollments
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_supplier_po_enrollment_transfer();

CREATE OR REPLACE FUNCTION commerce.check_supplier_item_not_internal() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  supplier_code text;
BEGIN
  SELECT s.code INTO supplier_code
  FROM commerce.supplier_items si
  JOIN commerce.suppliers s ON s.id = si.supplier_id
  WHERE si.id = NEW.id AND s.supplying_site_id IS NOT NULL;
  IF FOUND THEN
    RAISE EXCEPTION 'Internal supplier % offers what its site carries, so it has no supplier items', supplier_code
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_supplier_items_check_not_internal ON commerce.supplier_items;
CREATE CONSTRAINT TRIGGER trg_supplier_items_check_not_internal
AFTER INSERT OR UPDATE OF supplier_id ON commerce.supplier_items
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_supplier_item_not_internal();
