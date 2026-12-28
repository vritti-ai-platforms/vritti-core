import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { ContentPriceViewDto } from '@domain/uom-conversions/dto/entity/content-price-view.dto';
import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { type InventoryTracking, InventoryTrackingValues } from '@/db/schema';

export class ReceiveWithInvoiceOpenLineDto {
  allocationId: string | null;
  purchaseOrderItemId: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
  purchaseId: string | null;
  purchaseNumber: string | null;
  // Whether the goods arrive with no order: the line comes from a released allocation, not an order line
  receivedWithoutOrder: boolean;
  inventoryItemId: string;
  inventoryItemName: string;
  isLotTracked: boolean;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  orderedQty: number;
  receivedQty: number;
  openQty: number;
  unitPrice: CurrencyAmountDto;
  // What the price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  isPriced: boolean;
  // Why receiving it is refused: it is not on a purchase order yet, so receiving would order an item the site has blocked
  // buying; null when it may be received
  orderBlockedReason: string | null;

  // Shapes a released direct purchase allocation an invoice may receive, its quantities in the allocation's unit: open is
  // what is not yet on a PO (what other draft invoices drafted is already on theirs)
  static fromAllocation(row: OrderingAllocationRow, openPrimaryQty: Decimal): ReceiveWithInvoiceOpenLineDto {
    const inUnit = (primaryQty: Decimal.Value) =>
      new Decimal(primaryQty).times(row.uomQty).dividedBy(row.primaryUomQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
    const dto = new ReceiveWithInvoiceOpenLineDto();
    dto.allocationId = row.id;
    dto.purchaseOrderItemId = null;
    dto.purchaseOrderId = null;
    dto.poNumber = null;
    dto.purchaseId = row.purchaseId;
    dto.purchaseNumber = row.purchaseNumber;
    dto.receivedWithoutOrder = true;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.isLotTracked = ReceiveWithInvoiceOpenLineDto.isLotTracked(row);
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.orderedQty = row.uomQty;
    dto.openQty = inUnit(openPrimaryQty).toNumber();
    dto.receivedQty = Decimal.max(0, new Decimal(row.uomQty).minus(dto.openQty)).toNumber();
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice ?? 0n, row.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(row, row.currencyCode);
    dto.isPriced = row.unitPrice !== null;
    dto.orderBlockedReason = row.purchasingBlockedReason;
    return dto;
  }

  // Shapes a confirmed PO line invoiced with the goods an invoice may receive, its quantities in the line's
  // unit: open is what it is due less what is received and what other draft invoices carry (given in primary units)
  static fromOrderLine(
    line: PurchaseOrderItemRow,
    po: Pick<PurchaseOrderRow, 'id' | 'poNumber'>,
    pendingPrimaryQty: number,
  ): ReceiveWithInvoiceOpenLineDto {
    const inUnit = (primaryQty: Decimal.Value) =>
      new Decimal(primaryQty)
        .times(line.uomQty)
        .dividedBy(line.primaryUomQty)
        .toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
    const due = new Decimal(line.primaryUomQty).plus(line.freePrimaryQty).minus(line.cancelledPrimaryQty);
    const dto = new ReceiveWithInvoiceOpenLineDto();
    dto.allocationId = null;
    dto.purchaseOrderItemId = line.id;
    dto.purchaseOrderId = po.id;
    dto.poNumber = po.poNumber;
    dto.purchaseId = null;
    dto.purchaseNumber = null;
    dto.receivedWithoutOrder = false;
    dto.inventoryItemId = line.inventoryItemId;
    dto.inventoryItemName = line.inventoryItemName ?? '';
    dto.isLotTracked = ReceiveWithInvoiceOpenLineDto.isLotTracked(line);
    dto.uomId = line.uomId;
    dto.uomSymbol = line.orderUomSymbol;
    dto.primaryUomSymbol = line.primaryUomSymbol;
    dto.orderedQty = inUnit(due).toNumber();
    dto.receivedQty = inUnit(line.receivedPrimaryQty).toNumber();
    dto.openQty = Decimal.max(0, inUnit(due.minus(line.receivedPrimaryQty).minus(pendingPrimaryQty))).toNumber();
    dto.unitPrice = CurrencyAmountDto.from(line.unitPrice, line.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(line, line.currencyCode);
    dto.isPriced = true;
    dto.orderBlockedReason = null;
    return dto;
  }

  // Whether an item is received in lots, so its invoice lines carry a batch
  static isLotTracked(row: { tracking: InventoryTracking }): boolean {
    return row.tracking === InventoryTrackingValues.LOT || row.tracking === InventoryTrackingValues.LOT_SERIAL;
  }
}
