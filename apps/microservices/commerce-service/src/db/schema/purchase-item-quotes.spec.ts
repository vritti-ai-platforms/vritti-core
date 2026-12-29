import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { purchaseItemProgress, purchaseItems } from '@/db/schema';

// Quotes hang on the purchase and the inventory item, not on the purchase item's row: an item removed from a purchase
// and added back is a new row, and the quotations the purchase already has still quote it
describe('the suppliers quoting a purchase item', () => {
  it("counts the quotations of the item's purchase that quote its inventory item", () => {
    const { sql } = new QueryBuilder()
      .select({ total: purchaseItemProgress.quotingSuppliers('2026-12-29') })
      .from(purchaseItems)
      .toSQL();
    expect(sql).toContain(
      '"supplier_quotation_items"."inventory_item_id" = "commerce"."purchase_items"."inventory_item_id"',
    );
    expect(sql).toContain('"supplier_quotations"."purchase_id" = "commerce"."purchase_items"."purchase_id"');
  });
});
