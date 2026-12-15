-- Keeps a site's purchase to its own site, whoever writes: every item of a purchase raised by a site (purchases.site_id
-- set) is for that site (purchase_items.site_id). A purchase with no site spans the purchasing org's sites and takes
-- items for any of them.
--
-- The checks run when the transaction commits, on the rows as they stand then. The services refuse an item for another
-- site with a clear message first, and row-level security keeps a site to its own; this is the backstop for any other
-- writer.
--
-- Lives here because Drizzle Kit has no trigger API. Replayed in filename order on every deploy by
-- runMigrationsAndGrants, so a dropped trigger heals itself.

CREATE OR REPLACE FUNCTION commerce.check_purchase_item_site() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  item record;
  purchase_site uuid;
BEGIN
  SELECT i.id, i.purchase_id, i.site_id INTO item FROM commerce.purchase_items i WHERE i.id = NEW.id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT p.site_id INTO purchase_site FROM commerce.purchases p WHERE p.id = item.purchase_id;
  IF purchase_site IS NOT NULL AND purchase_site <> item.site_id THEN
    RAISE EXCEPTION 'Purchase item % is for another site than the site purchase it is on', item.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_purchase_items_check_site ON commerce.purchase_items;
CREATE CONSTRAINT TRIGGER trg_purchase_items_check_site
AFTER INSERT OR UPDATE OF purchase_id, site_id ON commerce.purchase_items
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_purchase_item_site();

CREATE OR REPLACE FUNCTION commerce.check_purchase_site_items() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  purchase record;
BEGIN
  SELECT p.id, p.purchase_number, p.site_id INTO purchase FROM commerce.purchases p WHERE p.id = NEW.id;
  IF FOUND AND purchase.site_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM commerce.purchase_items i WHERE i.purchase_id = purchase.id AND i.site_id <> purchase.site_id
  ) THEN
    RAISE EXCEPTION 'Purchase % has items for another site than the site that raised it', purchase.purchase_number
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_purchases_check_site_items ON commerce.purchases;
CREATE CONSTRAINT TRIGGER trg_purchases_check_site_items
AFTER UPDATE OF site_id ON commerce.purchases
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_purchase_site_items();
