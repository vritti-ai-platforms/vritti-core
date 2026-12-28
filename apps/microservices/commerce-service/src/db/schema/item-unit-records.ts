import { eq } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder, unionAll } from '@vritti/api-sdk/drizzle-pg-core';
import { goodsReceiptItems } from './goods-receipt-items';
import { inventoryItemLotUomSizes } from './inventory-item-lot-uom-sizes';
import { inventoryItemLots } from './inventory-item-lots';
import { inventoryItemMrps } from './inventory-item-mrps';
import { inventoryItemStorageTypes } from './inventory-item-storage-types';
import { offeringBom } from './offering-variants';
import { purchaseItemAllocations } from './purchase-item-allocations';
import { purchaseItems } from './purchase-items';
import { purchaseOrderItems } from './purchase-orders';
import { supplierBillingLines } from './supplier-billing';
import { supplierItemPrices } from './supplier-item-prices';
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
      .select({ inventoryItemId: inventoryItemLots.inventoryItemId, uomId: inventoryItemLotUomSizes.uomId })
      .from(inventoryItemLotUomSizes)
      .innerJoin(inventoryItemLots, eq(inventoryItemLots.id, inventoryItemLotUomSizes.lotId)),
    new QueryBuilder()
      .select({ inventoryItemId: supplierItems.inventoryItemId, uomId: supplierItemPrices.contentUomId })
      .from(supplierItemPrices)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierItemPrices.supplierItemId)),
    new QueryBuilder()
      .select({ inventoryItemId: supplierQuotationItems.inventoryItemId, uomId: supplierQuotationItems.contentUomId })
      .from(supplierQuotationItems),
    new QueryBuilder()
      .select({ inventoryItemId: purchaseItems.inventoryItemId, uomId: purchaseItemAllocations.contentUomId })
      .from(purchaseItemAllocations)
      .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId)),
    new QueryBuilder()
      .select({ inventoryItemId: purchaseOrderItems.inventoryItemId, uomId: purchaseOrderItems.contentUomId })
      .from(purchaseOrderItems),
  );
}
