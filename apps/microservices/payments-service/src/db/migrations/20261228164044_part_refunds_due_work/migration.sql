-- Lists the organizations a payments sweep has work for, so a timer visits only those. SECURITY DEFINER and owned by the
-- migration role, so it reads across organizations past row level security; it returns organization ids only.
-- work: 'events' = outbox events not yet published, 'expiry' = unpaid intents past their window, 'refunds' = refunds
-- of a whole payment or a part the gateway has not confirmed. Any other value raises
CREATE OR REPLACE FUNCTION "payments"."organizations_with_due_work"(work text) RETURNS SETOF uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, payments
AS $$
BEGIN
  IF work = 'events' THEN
    RETURN QUERY
      SELECT DISTINCT e.organization_id FROM payments.payment_events AS e WHERE e.status = 'PENDING';
  ELSIF work = 'expiry' THEN
    RETURN QUERY
      SELECT DISTINCT i.organization_id FROM payments.payment_intents AS i
      WHERE i.status IN ('CREATED', 'REQUIRES_ACTION') AND i.expires_at < now();
  ELSIF work = 'refunds' THEN
    RETURN QUERY
      SELECT i.organization_id FROM payments.payment_intents AS i WHERE i.status = 'REFUND_PENDING'
      UNION
      SELECT r.organization_id FROM payments.payment_part_refunds AS r WHERE r.status = 'PENDING';
  ELSE
    RAISE EXCEPTION 'organizations_with_due_work: unknown work %', work;
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "payments"."organizations_with_due_work"(text) FROM PUBLIC;
