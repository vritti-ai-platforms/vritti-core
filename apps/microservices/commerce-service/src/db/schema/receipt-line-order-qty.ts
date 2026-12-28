import { type AnyColumn, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { purchaseOrderItems } from './purchase-orders';

// What a goods receipt line counts for on its order line, in the stock unit: pieces count as the order says whatever
// they weigh, anything else is what was put away
export function receiptLineOrderQty(
  line: Record<'quantity' | 'primaryUomQty' | 'packQty', AnyColumn>,
  orderLine: Pick<typeof purchaseOrderItems, 'uomQty' | 'primaryUomQty'>,
): SQL<number> {
  return sql<number>`case when ${line.packQty} is null then ${line.primaryUomQty} else round(${line.quantity} * ${orderLine.primaryUomQty} / ${orderLine.uomQty}, 3) end`;
}
