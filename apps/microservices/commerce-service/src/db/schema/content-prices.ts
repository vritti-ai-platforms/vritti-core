import Decimal from '@vritti/api-sdk/decimal';
import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import { type BatchSize, contentOfQuantity } from './batch-sizes';
import { goodsReceiptLots } from './goods-receipt-lots';
import { purchaseOrderItems } from './purchase-orders';
import { uom } from './uom';

// A price agreed for what the goods hold — 800 for a kilogram of fat — beside the unit price it comes to at the item's
// usual content; both null for a price of the goods themselves
export interface ContentPriceColumns {
  contentUomId: string | null;
  contentUnitPrice: bigint | null;
}

export const NO_CONTENT_PRICE: ContentPriceColumns = { contentUomId: null, contentUnitPrice: null };

// A price for the content with the item's usual content, which works out what a quantity of the goods costs
export interface ContentPrice extends BatchSize {
  uomId: string;
  symbol: string;
  unitPrice: bigint;
}

// Returns what a stock-unit quantity costs at a price for its content, in minor units: 1000 kg of milk at 38 = 1000 and
// 800 a kilogram of fat is 38 × 800
export function amountAtContent(contentUnitPrice: bigint, quantity: Decimal.Value, size: BatchSize): bigint {
  return BigInt(
    new Decimal(contentUnitPrice.toString())
      .times(quantity)
      .times(size.uomQty)
      .dividedBy(size.primaryUomQty)
      .toFixed(0, Decimal.ROUND_HALF_UP),
  );
}

// Returns what a batch's quantity is invoiced at by its content: the content at the decimals its unit takes, and its
// amount in minor units
export function contentInvoiced(
  contentUnitPrice: bigint,
  quantity: Decimal.Value,
  size: BatchSize,
  contentDecimals: number,
): { contentQty: number; amount: bigint } {
  const content = contentOfQuantity(quantity, size, contentDecimals);
  return {
    contentQty: content.toNumber(),
    amount: BigInt(content.times(contentUnitPrice.toString()).toFixed(0, Decimal.ROUND_HALF_UP)),
  };
}

// The symbol of the unit a price for the content is in, null for a price of the goods themselves
export function contentUomSymbolOf(contentUomId: AnyPgColumn): SQL<string | null> {
  // Nested so the columns keep their table names when the outer query reads one table
  const symbol = sql`select ${uom.symbol} from ${uom} where ${uom.id} = ${contentUomId}`;
  return sql<string | null>`(${symbol})`;
}

// The decimals of the unit a price for the content is in, null for a price of the goods themselves
export function contentUomDecimalsOf(contentUomId: AnyPgColumn): SQL<number | null> {
  const decimals = sql`select ${uom.decimals} from ${uom} where ${uom.id} = ${contentUomId}`;
  return sql<number | null>`(${decimals})`;
}

// Whether the joined order line is priced by the content its joined receipt lot was measured for
export function lotPricedByContent(): SQL<boolean> {
  return sql<boolean>`(${purchaseOrderItems.contentUnitPrice} is not null and ${goodsReceiptLots.uomId} is not distinct from ${purchaseOrderItems.contentUomId})`;
}

// What the joined order line charges for its unit of the joined receipt lot: by the lot's own content when it is priced
// by content, else the line's unit price
export function orderUnitPriceOfLot(): SQL<bigint> {
  return sql<bigint>`(case when ${lotPricedByContent()}
    then round(${purchaseOrderItems.contentUnitPrice} * ${goodsReceiptLots.uomQty} * ${purchaseOrderItems.primaryUomQty} / (${goodsReceiptLots.primaryUomQty} * ${purchaseOrderItems.uomQty}))::bigint
    else ${purchaseOrderItems.unitPrice} end)`.mapWith(BigInt);
}
