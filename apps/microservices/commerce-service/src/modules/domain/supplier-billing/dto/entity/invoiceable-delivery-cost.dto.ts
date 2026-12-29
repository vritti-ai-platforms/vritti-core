import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { BilledCostCategory } from '@/db/schema';
import type { DeliveryCostReceiptRow } from '../../repositories/supplier-billing-lines.repository';

// What a goods receipt took of freight, insurance or customs that an invoice can settle: for which item on which
// receipt and order, and how much of its quantity and amount no invoice has settled yet
export class InvoiceableDeliveryCostDto {
  deliveryCostReceiptId: string;
  category: BilledCostCategory;
  purchaseOrderId: string;
  poNumber: string;
  grNumber: string;
  inventoryItemName: string;
  primaryUomSymbol: string;
  quantity: number;
  openQuantity: number;
  value: CurrencyAmountDto;
  openValue: CurrencyAmountDto;

  static from(row: DeliveryCostReceiptRow): InvoiceableDeliveryCostDto {
    const open = new Decimal(row.quantity).minus(row.clearedQuantity);
    const dto = new InvoiceableDeliveryCostDto();
    dto.deliveryCostReceiptId = row.id;
    dto.category = row.category;
    dto.purchaseOrderId = row.purchaseOrderId;
    dto.poNumber = row.poNumber;
    dto.grNumber = row.grNumber;
    dto.inventoryItemName = row.inventoryItemName;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.quantity = row.quantity;
    dto.openQuantity = open.toNumber();
    dto.value = CurrencyAmountDto.from(row.value, row.poCurrencyCode);
    dto.openValue = CurrencyAmountDto.from(
      BigInt(
        new Decimal(row.value.toString())
          .times(open)
          .dividedBy(row.quantity)
          .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
          .toFixed(0),
      ),
      row.poCurrencyCode,
    );
    return dto;
  }
}
