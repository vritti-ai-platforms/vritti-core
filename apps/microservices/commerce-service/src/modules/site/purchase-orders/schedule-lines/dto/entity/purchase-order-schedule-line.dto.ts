import type { PurchaseScheduleLineRow } from '@domain/purchase-order-items/repositories/purchase-order-schedule-lines.repository';
import type { ScheduleLineFill } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';

export class PurchaseOrderScheduleLineDto {
  id: string;
  purchaseItemAllocationId: string | null;
  purchaseId: string | null;
  purchaseNumber: string | null;
  neededBy: string | null;
  deliveryDate: string;
  uomQty: number;
  primaryUomQty: number;
  cancelledPrimaryQty: number;
  duePrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;

  // Shapes a schedule line of a PO line with the purchase it orders for and what of its line's receipts and invoices
  // fill it, earliest delivery date first
  static from(row: PurchaseScheduleLineRow, fill: ScheduleLineFill | undefined): PurchaseOrderScheduleLineDto {
    const dto = new PurchaseOrderScheduleLineDto();
    dto.id = row.id;
    dto.purchaseItemAllocationId = row.purchaseItemAllocationId;
    dto.purchaseId = row.purchaseId;
    dto.purchaseNumber = row.purchaseNumber;
    dto.neededBy = row.neededBy;
    dto.deliveryDate = row.deliveryDate;
    dto.uomQty = row.uomQty;
    dto.primaryUomQty = row.primaryUomQty;
    dto.cancelledPrimaryQty = row.cancelledPrimaryQty;
    dto.duePrimaryQty = fill?.duePrimaryQty ?? 0;
    dto.receivedPrimaryQty = fill?.receivedPrimaryQty ?? 0;
    dto.invoicedPrimaryQty = fill?.invoicedPrimaryQty ?? 0;
    return dto;
  }
}
