-- Orders placed before an order named its sales organization and channel are put under one by a guess: the sales
-- organization is the only one of the order's legal entity, and the channel is that sales organization's channel coded
-- "online" for an order placed online, "retail" for one staff took, or its first channel when it has neither. An order
-- whose legal entity has no sales organization, or several, is left as it is. Sales organizations live in core, which
-- shares this database where the two are deployed together; where it does not, nothing is moved
DO $$
BEGIN
  IF to_regclass('core.sales_organizations') IS NULL OR to_regclass('core.sales_organization_channels') IS NULL THEN
    RETURN;
  END IF;
  EXECUTE $move$
    UPDATE "commerce"."orders" AS o
    SET "sales_organization_id" = picked.sales_organization_id,
        "distribution_channel_id" = picked.distribution_channel_id
    FROM (
      SELECT placed.id AS order_id,
        so.id AS sales_organization_id,
        (
          SELECT soc.distribution_channel_id
          FROM core.sales_organization_channels soc
          JOIN core.distribution_channels dc ON dc.id = soc.distribution_channel_id
          WHERE soc.sales_organization_id = so.id
          ORDER BY (dc.code = CASE WHEN placed.channel::text = 'ONLINE' THEN 'online' ELSE 'retail' END) DESC,
            soc.created_at
          LIMIT 1
        ) AS distribution_channel_id
      FROM "commerce"."orders" placed
      JOIN core.sales_organizations so ON so.legal_entity_id = placed.legal_entity_id
      WHERE placed.sales_organization_id IS NULL
        AND (SELECT count(*) FROM core.sales_organizations other WHERE other.legal_entity_id = placed.legal_entity_id) = 1
    ) picked
    WHERE o.id = picked.order_id AND picked.distribution_channel_id IS NOT NULL
  $move$;
END $$;
