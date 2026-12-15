import Decimal from '@vritti/api-sdk/decimal';
import type { StockTransferItemRow } from '../../repositories/stock-transfer-items.repository';

export class StockTransferItemRowDto {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  sku: string;
  uomId: string;
  uomSymbol: string;
  unitQty: number;
  stockQty: number;
  stockUomSymbol: string;
  neededBy: string | null;
  issuedQty: number;
  inTransitQty: number;
  receivedQty: number;
  writtenOffQty: number;
  cancelledQty: number;
  remainingQty: number;
  cancelReason: string | null;
  purchaseItemAllocationId: string | null;

  // Shapes one item with how far it has got, every quantity but unitQty in the item's stock unit
  static from(row: StockTransferItemRow): StockTransferItemRowDto {
    const dto = new StockTransferItemRowDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.itemName;
    dto.sku = row.itemSku;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.unitQty = row.unitQty;
    dto.stockQty = row.stockQty;
    dto.stockUomSymbol = row.stockUomSymbol;
    dto.neededBy = row.neededBy;
    dto.issuedQty = row.issuedQty;
    dto.inTransitQty = inTransitOf(row).toNumber();
    dto.receivedQty = row.receivedQty;
    dto.writtenOffQty = row.writtenOffQty;
    dto.cancelledQty = row.cancelledStockQty;
    dto.remainingQty = remainingOf(row).toNumber();
    dto.cancelReason = row.cancelReason;
    dto.purchaseItemAllocationId = row.purchaseItemAllocationId;
    return dto;
  }
}

// What of the item is still to issue: requested less cancelled less issued
export function remainingOf(row: Pick<StockTransferItemRow, 'stockQty' | 'cancelledStockQty' | 'issuedQty'>): Decimal {
  return new Decimal(row.stockQty).minus(row.cancelledStockQty).minus(row.issuedQty);
}

// What of the item is on its way: issued less received less written off
export function inTransitOf(row: Pick<StockTransferItemRow, 'issuedQty' | 'receivedQty' | 'writtenOffQty'>): Decimal {
  return new Decimal(row.issuedQty).minus(row.receivedQty).minus(row.writtenOffQty);
}
