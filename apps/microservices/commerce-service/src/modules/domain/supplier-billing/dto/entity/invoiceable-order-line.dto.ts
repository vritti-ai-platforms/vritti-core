import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { InvoiceableOrderLineRow } from '../../repositories/invoiceable-goods-receipts.repository';

export class InvoiceableOrderLineDto {
  purchaseOrderItemId: string;
  purchaseOrderId: string;
  poNumber: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  poUnitPrice: CurrencyAmountDto;
  openPrimaryQty: number;
  openQty: number;

  // Shapes an order line with what no invoice bills of it yet, also in its own unit
  static from(row: InvoiceableOrderLineRow): InvoiceableOrderLineDto {
    const dto = new InvoiceableOrderLineDto();
    dto.purchaseOrderItemId = row.purchaseOrderItemId;
    dto.purchaseOrderId = row.purchaseOrderId;
    dto.poNumber = row.poNumber;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName ?? '';
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.poUnitPrice = CurrencyAmountDto.from(row.poUnitPrice, row.poCurrencyCode);
    dto.openPrimaryQty = row.openPrimaryQty;
    dto.openQty = new Decimal(row.openPrimaryQty)
      .times(row.poUomQty)
      .div(row.poPrimaryUomQty)
      .toDecimalPlaces(3)
      .toNumber();
    return dto;
  }
}
