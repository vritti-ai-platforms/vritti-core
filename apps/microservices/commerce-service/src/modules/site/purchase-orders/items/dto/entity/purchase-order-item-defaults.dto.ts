import type { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class PurchaseOrderItemDefaultsDto {
  uomId: string | null;
  mrpId: string | null;
  mrp: CurrencyAmountDto | null;
  supplierItemCode: string | null;
  minOrderQuantity: number | null;
  unitPrice: CurrencyAmountDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  expectedDeliveryDate: string;
}
