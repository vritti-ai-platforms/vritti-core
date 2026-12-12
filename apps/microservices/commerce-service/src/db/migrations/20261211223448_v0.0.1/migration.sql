-- Sourcing rules become typed and ordered: `rule` from is_blocked, and every allowed rule a place in its item's order
-- at the site (the preferred rule first, then the others by age). order_key is a temporary helper (api-sdk
-- src/ordering/order-key.sql), dropped at the end.
CREATE EXTENSION IF NOT EXISTS btree_gist SCHEMA "commerce";
--> statement-breakpoint
CREATE FUNCTION pg_temp.order_key(n int) RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT AS $$
DECLARE
  digits constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  width int;
  head text;
  rest int := n;
  body text := '';
BEGIN
  IF n < 62 THEN width := 1; head := 'a';
  ELSIF n < 62 + 3844 THEN width := 2; head := 'b'; rest := n - 62;
  ELSIF n < 62 + 3844 + 238328 THEN width := 3; head := 'c'; rest := n - 62 - 3844;
  ELSE RAISE EXCEPTION 'order_key: % rows in one scope is more than it covers', n;
  END IF;
  FOR i IN 1..width LOOP
    body := substr(digits, rest % 62 + 1, 1) || body;
    rest := rest / 62;
  END LOOP;
  RETURN head || body;
END;
$$;
--> statement-breakpoint
UPDATE "commerce"."inventory_item_sourcing_rules"
SET "rule" = CASE WHEN "is_blocked" THEN 'BLOCKED'::"commerce"."sourcing_rule" ELSE 'ALLOWED'::"commerce"."sourcing_rule" END;
--> statement-breakpoint
UPDATE "commerce"."inventory_item_sourcing_rules" r
SET "sort_key" = pg_temp.order_key(o.n::int)
FROM (
  SELECT "id",
         row_number() OVER (
           PARTITION BY "inventory_item_id", "site_id"
           ORDER BY "is_preferred" DESC, "created_at", "id"
         ) - 1 AS n
  FROM "commerce"."inventory_item_sourcing_rules"
  WHERE NOT "is_blocked"
) o
WHERE r."id" = o."id";
--> statement-breakpoint
DROP FUNCTION pg_temp.order_key(int);
