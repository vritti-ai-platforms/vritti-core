import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { ContentPriceViewDto } from '@domain/uom-conversions/dto/entity/content-price-view.dto';
import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { InventoryTrackingValues } from '@/db/schema';

export class DirectReceiptOpenLineDto {
  allocationId: string;
  purchaseId: string;
  purchaseNumber: string;
  purchaseItemId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  isLotTracked: boolean;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  allocatedQty: number;
  openQty: number;
  openPrimaryQty: number;
  neededBy: string | null;
  unitPrice: CurrencyAmountDto;
  // What the price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  isPriced: boolean;
  // Why receiving it is refused: the site has blocked buying its item; null when it may be received
  receiveBlockedReason: string | null;

  // Shapes a released allocation a direct receipt may still receive, what is open of it given in primary units and
  // shown in the allocation's unit
  static from(row: OrderingAllocationRow, openPrimaryQty: Decimal): DirectReceiptOpenLineDto {
    const dto = new DirectReceiptOpenLineDto();
    dto.allocationId = row.id;
    dto.purchaseId = row.purchaseId;
    dto.purchaseNumber = row.purchaseNumber;
    dto.purchaseItemId = row.purchaseItemId;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.isLotTracked =
      row.tracking === InventoryTrackingValues.LOT || row.tracking === InventoryTrackingValues.LOT_SERIAL;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.allocatedQty = row.uomQty;
    dto.openQty = openPrimaryQty
      .times(row.uomQty)
      .dividedBy(row.primaryUomQty)
      .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
      .toNumber();
    dto.openPrimaryQty = openPrimaryQty.toNumber();
    dto.neededBy = row.neededBy;
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice ?? 0n, row.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(row, row.currencyCode);
    dto.isPriced = row.unitPrice !== null;
    dto.receiveBlockedReason = row.purchasingBlockedReason;
    return dto;
  }
}
