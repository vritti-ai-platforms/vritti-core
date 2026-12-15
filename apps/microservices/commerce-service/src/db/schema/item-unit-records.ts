import { QueryBuilder, unionAll } from '@vritti/api-sdk/drizzle-pg-core';
import { goodsReceiptItems } from './goods-receipt-items';
import { inventoryItemMrps } from './inventory-item-mrps';
import { inventoryItemStorageTypes } from './inventory-item-storage-types';
import { offeringBom } from './offering-variants';
import { purchaseOrderItems } from './purchase-orders';
import { stockTransferItems } from './stock-transfer-items';
import { supplierBillingLines } from './supplier-billing';
import { supplierQuotationItems } from './supplier-quotations';
import { supplierItems } from './suppliers';

// Builds every record holding an item's figures in a unit, as its item and unit, a record possibly listed twice
export function itemUnitRecords() {
  return unionAll(
    new QueryBuilder()
      .select({ inventoryItemId: supplierBillingLines.inventoryItemId, uomId: supplierBillingLines.uomId })
      .from(supplierBillingLines),
    new QueryBuilder()
      .select({ inventoryItemId: supplierItems.inventoryItemId, uomId: supplierItems.uomId })
      .from(supplierItems),
    new QueryBuilder()
      .select({ inventoryItemId: supplierQuotationItems.inventoryItemId, uomId: supplierQuotationItems.uomId })
      .from(supplierQuotationItems),
    new QueryBuilder()
      .select({ inventoryItemId: purchaseOrderItems.inventoryItemId, uomId: purchaseOrderItems.uomId })
      .from(purchaseOrderItems),
    new QueryBuilder()
      .select({ inventoryItemId: goodsReceiptItems.inventoryItemId, uomId: goodsReceiptItems.uomId })
      .from(goodsReceiptItems),
    new QueryBuilder()
      .select({ inventoryItemId: inventoryItemMrps.inventoryItemId, uomId: inventoryItemMrps.uomId })
      .from(inventoryItemMrps),
    new QueryBuilder()
      .select({ inventoryItemId: inventoryItemStorageTypes.inventoryItemId, uomId: inventoryItemStorageTypes.uomId })
      .from(inventoryItemStorageTypes),
    new QueryBuilder()
      .select({ inventoryItemId: offeringBom.inventoryItemId, uomId: offeringBom.uomId })
      .from(offeringBom),
    new QueryBuilder()
      .select({ inventoryItemId: stockTransferItems.inventoryItemId, uomId: stockTransferItems.uomId })
      .from(stockTransferItems),
  );
}
