import type { LastOrderRefDto } from '@domain/supplier-item-prices/dto/entity/supplier-item-price-in-force.dto';
import type { ContentPriceViewDto } from '@domain/uom-conversions/dto/entity/content-price-view.dto';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PurchaseConfirmation, PurchaseInvoiceMatching, PurchaseInvoicing } from '@/db/schema';

export class PurchaseOrderItemDefaultsDto {
  uomId: string | null;
  mrpId: string | null;
  mrp: CurrencyAmountDto | null;
  supplierItemCode: string | null;
  minOrderQuantity: number | null;
  orderMultiple: number | null;
  unitPrice: CurrencyAmountDto | null;
  // What that price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  // The purchase order the unit price is read from when the supplier's item has no price in force: what the site
  // last ordered it at for the MRP; null for a price in force, or no price
  unitPriceLastOrder: LastOrderRefDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The supplier's, which the line keeps unless changed on it
  confirmation: PurchaseConfirmation;
  invoicing: PurchaseInvoicing;
  invoiceMatching: PurchaseInvoiceMatching;
  underDeliveryTolerancePct: number;
  overDeliveryTolerancePct: number;
  unlimitedOverDelivery: boolean;
  expectedDeliveryDate: string;
}
