import { eq } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  deliveryCostScalesOf,
  quotationItemScalesOf,
  supplierDeliveryCosts,
  supplierItemPrices,
  supplierPriceScalesOf,
  supplierQuotationItems,
} from '@/db/schema';

// A query over one table writes a select field's own columns without their table names; the breaks are read by a
// subquery that names the outer row, so they have to keep theirs or the outer id would read the breaks' own
describe('quantity breaks read beside their price', () => {
  it("joins a price's breaks to the price, by table name, in a query over prices alone", () => {
    const { sql } = new QueryBuilder()
      .select({ id: supplierItemPrices.id, scales: supplierPriceScalesOf(supplierItemPrices.id) })
      .from(supplierItemPrices)
      .where(eq(supplierItemPrices.id, 'price-1'))
      .toSQL();
    expect(sql).toContain('"supplier_item_price_scales"."price_id" = "commerce"."supplier_item_prices"."id"');
  });

  it("joins a quotation line's breaks to the line, by table name, in a query over lines alone", () => {
    const { sql } = new QueryBuilder()
      .select({ id: supplierQuotationItems.id, scales: quotationItemScalesOf(supplierQuotationItems.id) })
      .from(supplierQuotationItems)
      .toSQL();
    expect(sql).toContain(
      '"supplier_quotation_item_scales"."quotation_item_id" = "commerce"."supplier_quotation_items"."id"',
    );
  });

  it("joins a delivery cost's breaks to the cost, by table name, in a query over delivery costs alone", () => {
    const { sql } = new QueryBuilder()
      .select({ id: supplierDeliveryCosts.id, scales: deliveryCostScalesOf(supplierDeliveryCosts.id) })
      .from(supplierDeliveryCosts)
      .toSQL();
    expect(sql).toContain(
      '"supplier_delivery_cost_scales"."delivery_cost_id" = "commerce"."supplier_delivery_costs"."id"',
    );
  });
});
