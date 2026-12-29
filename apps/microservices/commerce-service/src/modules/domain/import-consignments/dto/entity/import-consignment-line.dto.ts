import Decimal from '@vritti/api-sdk/decimal';
import type { ImportConsignmentLineRow } from '../../repositories/import-consignment-lines.repository';

export class ImportConsignmentLineDto {
  id: string;
  inboundDeliveryId: string;
  deliveryNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseOrderId: string;
  poNumber: string;
  inventoryItemId: string;
  inventoryItemName: string;
  // Both quantities are in the item's stock unit
  uomSymbol: string;
  quantity: number;
  receivedQuantity: number;
  commodityCode: string | null;
  originCountryCode: string | null;

  static from(row: ImportConsignmentLineRow): ImportConsignmentLineDto {
    const dto = new ImportConsignmentLineDto();
    dto.id = row.id;
    dto.inboundDeliveryId = row.inboundDeliveryId;
    dto.deliveryNumber = row.deliveryNumber;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName;
    dto.purchaseOrderId = row.purchaseOrderId;
    dto.poNumber = row.poNumber;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomSymbol = row.uomSymbol;
    dto.quantity = row.quantity;
    dto.receivedQuantity = new Decimal(row.receivedQuantity).toNumber();
    dto.commodityCode = row.commodityCode;
    dto.originCountryCode = row.originCountryCode;
    return dto;
  }
}
