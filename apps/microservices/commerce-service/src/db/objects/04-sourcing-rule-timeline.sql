-- Keeps a site's sourcing rules a timeline, whoever writes them:
--   * a supplier has at most one rule for an item at a site on any day;
--   * no two allowed rules of an item at a site share an order key on the same day, so the order on a day is total.
-- Periods are daterange(valid_from, valid_to, '[]'); an empty bound is unbounded. Deferred to commit, so a change that
-- splits and re-keys rules in several statements is checked on the rules as they stand at the end. The services build
-- every change with @vritti/api-sdk/ordering (placeRule / removeRule / reorderOverTime) and never make an overlap; this
-- is the backstop. Needs btree_gist (created by the 2026-12-11 sourcing-rules data migration).
--
-- Lives here because Drizzle Kit has no exclusion-constraint API. Replayed on every deploy (idempotent).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'inventory_item_sourcing_rules_supplier_excl'
      AND conrelid = 'commerce.inventory_item_sourcing_rules'::regclass
  ) THEN
    ALTER TABLE commerce.inventory_item_sourcing_rules
      ADD CONSTRAINT inventory_item_sourcing_rules_supplier_excl
      EXCLUDE USING gist (
        inventory_item_id WITH =,
        site_id WITH =,
        supplier_id WITH =,
        daterange(valid_from, valid_to, '[]') WITH &&
      )
      DEFERRABLE INITIALLY DEFERRED;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'inventory_item_sourcing_rules_order_excl'
      AND conrelid = 'commerce.inventory_item_sourcing_rules'::regclass
  ) THEN
    ALTER TABLE commerce.inventory_item_sourcing_rules
      ADD CONSTRAINT inventory_item_sourcing_rules_order_excl
      EXCLUDE USING gist (
        inventory_item_id WITH =,
        site_id WITH =,
        sort_key WITH =,
        daterange(valid_from, valid_to, '[]') WITH &&
      )
      WHERE (sort_key IS NOT NULL)
      DEFERRABLE INITIALLY DEFERRED;
  END IF;
END;
$$;
