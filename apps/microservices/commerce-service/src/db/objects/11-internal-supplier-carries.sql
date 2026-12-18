-- Whether an internal supplier — one of our sites supplying others (suppliers.supplying_site_id set) — carries any of
-- the items at its site and has not blocked them. Within its own legal entity an internal supplier offers what its site
-- carries, with no supplier items, so an outlet choosing it as a source needs that answer.
--
-- Runs as its owner, past row-level security: a site reads only its own site items, so a check made under its policies
-- would never see the supplying site's. It answers only within the request's organization and only when the supplier
-- is enrolled in one of the request's purchasing organizations (or the request is the organization's), and only a yes
-- or no comes back, never the rows.
--
-- Replayed in filename order on every deploy by runMigrationsAndGrants.

CREATE OR REPLACE FUNCTION commerce.internal_supplier_carries(offering_supplier_id uuid, offered_item_ids uuid[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM commerce.suppliers s
    JOIN commerce.inventory_item_sites iis
      ON iis.organization_id = s.organization_id AND iis.site_id = s.supplying_site_id
    WHERE s.id = offering_supplier_id
      AND s.organization_id = nullif(current_setting('app.org_id', true), '')::uuid
      AND iis.inventory_item_id = ANY(offered_item_ids)
      AND iis.status <> 'BLOCKED'
      AND (
        (
          nullif(current_setting('app.le_id', true), '') IS NULL
          AND nullif(current_setting('app.site_id', true), '') IS NULL
          AND nullif(current_setting('app.site_group_id', true), '') IS NULL
          AND nullif(current_setting('app.purchasing_org_id', true), '') IS NULL
        )
        OR EXISTS (
          SELECT 1
          FROM commerce.supplier_po_enrollments e
          WHERE e.supplier_id = s.id
            AND e.organization_id = s.organization_id
            AND e.purchasing_organization_id = ANY(array_append(
              coalesce(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[], '{}'),
              nullif(current_setting('app.purchasing_org_id', true), '')::uuid
            ))
        )
      )
  )
$$;
