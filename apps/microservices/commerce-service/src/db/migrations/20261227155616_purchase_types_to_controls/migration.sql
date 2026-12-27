-- Each purchase type becomes the three controls it stood for; a stock transfer keeps the defaults, since it follows
-- from the supplier being one of our own sites, and goods received with no order have nothing to confirm
UPDATE "commerce"."supplier_po_enrollments" SET
  "confirmation" = CASE
    WHEN "purchase_type"::text = 'ANNOUNCED' THEN 'INBOUND_DELIVERY'
    WHEN "confirmation_required" AND "purchase_type"::text NOT IN ('DIRECT_RECEIPT', 'DIRECT_PURCHASE', 'STOCK_TRANSFER') THEN 'ORDER_CONFIRMATION'
    ELSE 'NONE' END::"commerce"."purchase_confirmation",
  "invoicing" = CASE
    WHEN "purchase_type"::text IN ('ORDER_INVOICE_WITH_GOODS', 'DIRECT_PURCHASE') THEN 'INVOICE_WITH_GOODS'
    WHEN "purchase_type"::text = 'SELF_INVOICING' THEN 'SELF_INVOICING'
    ELSE 'SUPPLIER_INVOICE' END::"commerce"."purchase_invoicing",
  "ordering" = CASE
    WHEN "purchase_type"::text IN ('DIRECT_RECEIPT', 'DIRECT_PURCHASE') THEN 'RECEIPT_WITHOUT_ORDER_ALLOWED'
    ELSE 'ORDER_REQUIRED' END::"commerce"."purchase_ordering";
--> statement-breakpoint
UPDATE "commerce"."purchase_orders" SET
  "confirmation" = CASE
    WHEN "purchase_type"::text = 'ANNOUNCED' THEN 'INBOUND_DELIVERY'
    ELSE 'NONE' END::"commerce"."purchase_confirmation",
  "invoicing" = CASE
    WHEN "purchase_type"::text IN ('ORDER_INVOICE_WITH_GOODS', 'DIRECT_PURCHASE') THEN 'INVOICE_WITH_GOODS'
    WHEN "purchase_type"::text = 'SELF_INVOICING' THEN 'SELF_INVOICING'
    ELSE 'SUPPLIER_INVOICE' END::"commerce"."purchase_invoicing",
  "ordering" = CASE
    WHEN "purchase_type"::text IN ('DIRECT_RECEIPT', 'DIRECT_PURCHASE') THEN 'RECEIPT_WITHOUT_ORDER_ALLOWED'
    ELSE 'ORDER_REQUIRED' END::"commerce"."purchase_ordering";
--> statement-breakpoint
-- The check that only our own sites are bought from by stock transfer reads the purchase type, which goes; the database
-- objects replayed after the migrations check the three controls instead
DROP TRIGGER IF EXISTS "trg_supplier_po_enrollments_check_transfer" ON "commerce"."supplier_po_enrollments";
--> statement-breakpoint
DROP FUNCTION IF EXISTS "commerce"."check_supplier_po_enrollment_transfer"();
