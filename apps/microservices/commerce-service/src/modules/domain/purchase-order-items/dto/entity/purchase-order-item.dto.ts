import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  DisplayUnitRatios,
  FrozenPriceStep,
  LinePriceSource,
  PurchaseConfirmation,
  PurchaseInvoiceMatching,
  PurchaseInvoicing,
} from '@/db/schema';
import { ContentPriceViewDto } from '../../../uom-conversions/dto/entity/content-price-view.dto';
import type { PurchaseOrderItemRow } from '../../repositories/purchase-order-items.repository';

export class PurchaseOrderItemDto {
  id: string;
  purchaseOrderId: string;
  inventoryItemId: string;
  inventoryItemName: string;
  // The supplier's code and name for the item when it was ordered
  supplierItemCode: string | null;
  supplierItemName: string | null;
  expectedDeliveryDate: string;
  // The earliest a purchase item the line orders for is needed by; null when the line orders for none with a date
  neededBy: string | null;
  inboundDeliveryNumbers: string[];
  inboundDeliveryIds: string[];
  inboundDeliveryDates: string[];
  taxDate: string;
  isTaxDateOverridden: boolean;
  isTaxDateLocked: boolean;
  // Why the order's site has blocked buying the item: the line may be lowered but not raised; null while it has not
  purchasingBlockedReason: string | null;
  uomId: string;
  orderUomSymbol: string;
  orderUomDecimals: number;
  mrpId: string | null;
  mrp: CurrencyAmountDto | null;
  uomQty: number;
  expectedFreeQty: number;
  receivedQty: number;
  primaryUomQty: number;
  expectedFreePrimaryQty: number;
  receivedPrimaryQty: number;
  rejectedPrimaryQty: number;
  invoicedPrimaryQty: number;
  returnedPrimaryQty: number;
  cancelledPrimaryQty: number;
  duePrimaryQty: number;
  openToReceivePrimaryQty: number;
  openToInvoicePrimaryQty: number;
  primaryUomSymbol: string;
  currencyCode: string;
  unitPrice: CurrencyAmountDto;
  // What the price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  isEstimatedPrice: boolean;
  // What the supplier sends before the line's goods, and how its invoice comes
  confirmation: PurchaseConfirmation;
  invoicing: PurchaseInvoicing;
  // What its invoice is matched to, and whether more invoices of it are expected
  invoiceMatching: PurchaseInvoiceMatching;
  finalInvoice: boolean;
  // How far its delivery may stray from what is ordered, in percent, and whether more goods are expected
  underDeliveryTolerancePct: number;
  overDeliveryTolerancePct: number;
  unlimitedOverDelivery: boolean;
  deliveryCompleted: boolean;
  // The steps of the supplying company's pricing scheme that priced the line, for everything the PO orders of its
  // item; null when no catalog priced it
  priceSteps: FrozenPriceStep[] | null;
  // Where the unit price came from; null when the line carries none, or it was not recorded
  priceSource: LinePriceSource | null;
  primaryUomUnitPrice: CurrencyAmountDto;
  totalPrice: CurrencyAmountDto;
  sourceUnitPrice: CurrencyAmountDto | null;
  // What the supplier quoted for the content in its own currency, null when that is the PO's or none was
  sourceContentUnitPrice: CurrencyAmountDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;

  // Shapes a line with its counters; due = ordered + free − cancelled, open to receive = due − received until its
  // delivery is completed, open to invoice = received − returned − invoiced, all in primary units
  static from(row: PurchaseOrderItemRow): PurchaseOrderItemDto {
    const dto = new PurchaseOrderItemDto();
    // A primary quantity in the line unit, by the line's own ordered-to-primary ratio
    const inLineUnit = (primaryQty: number) =>
      row.primaryUomQty === 0
        ? 0
        : new Decimal(primaryQty).times(row.uomQty).div(row.primaryUomQty).toDecimalPlaces(3).toNumber();
    const due = new Decimal(row.primaryUomQty).plus(row.freePrimaryQty).minus(row.cancelledPrimaryQty);
    dto.id = row.id;
    dto.purchaseOrderId = row.purchaseOrderId;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName ?? '';
    dto.supplierItemCode = row.supplierItemCode;
    dto.supplierItemName = row.supplierItemName;
    dto.expectedDeliveryDate = row.expectedDeliveryDate;
    dto.neededBy = row.neededBy;
    dto.inboundDeliveryNumbers = row.inboundDeliveryNumbers;
    dto.inboundDeliveryIds = row.inboundDeliveryIds;
    dto.inboundDeliveryDates = row.inboundDeliveryDates;
    dto.taxDate = row.taxDate;
    dto.isTaxDateOverridden = row.isTaxDateOverridden;
    dto.isTaxDateLocked = row.isTaxDateLocked;
    dto.purchasingBlockedReason = row.purchasingBlockedReason;
    dto.uomId = row.uomId;
    dto.orderUomSymbol = row.orderUomSymbol;
    dto.orderUomDecimals = row.orderUomDecimals;
    dto.mrpId = row.mrpId;
    dto.mrp =
      row.mrpAmount !== null && row.mrpCurrencyCode ? CurrencyAmountDto.from(row.mrpAmount, row.mrpCurrencyCode) : null;
    dto.uomQty = row.uomQty;
    dto.expectedFreeQty = inLineUnit(row.freePrimaryQty);
    dto.receivedQty = inLineUnit(row.receivedPrimaryQty);
    dto.primaryUomQty = row.primaryUomQty;
    dto.expectedFreePrimaryQty = row.freePrimaryQty;
    dto.receivedPrimaryQty = row.receivedPrimaryQty;
    dto.rejectedPrimaryQty = row.rejectedPrimaryQty;
    dto.invoicedPrimaryQty = row.invoicedPrimaryQty;
    dto.returnedPrimaryQty = row.returnedPrimaryQty;
    dto.cancelledPrimaryQty = row.cancelledPrimaryQty;
    dto.duePrimaryQty = due.toNumber();
    dto.openToReceivePrimaryQty = row.deliveryCompleted
      ? 0
      : Decimal.max(0, due.minus(row.receivedPrimaryQty)).toNumber();
    dto.openToInvoicePrimaryQty = Decimal.max(
      0,
      new Decimal(row.receivedPrimaryQty).minus(row.returnedPrimaryQty).minus(row.invoicedPrimaryQty),
    ).toNumber();
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.currencyCode = row.currencyCode;
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, row.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(row, row.currencyCode);
    dto.isEstimatedPrice = row.isEstimatedPrice;
    dto.confirmation = row.confirmation;
    dto.invoicing = row.invoicing;
    dto.invoiceMatching = row.invoiceMatching;
    dto.finalInvoice = row.finalInvoice;
    dto.underDeliveryTolerancePct = row.underDeliveryTolerancePct;
    dto.overDeliveryTolerancePct = row.overDeliveryTolerancePct;
    dto.unlimitedOverDelivery = row.unlimitedOverDelivery;
    dto.deliveryCompleted = row.deliveryCompleted;
    dto.priceSteps = row.priceSteps;
    dto.priceSource = row.priceSource;
    dto.primaryUomUnitPrice = CurrencyAmountDto.from(row.primaryUomUnitPrice, row.currencyCode);
    dto.totalPrice = CurrencyAmountDto.from(row.totalPrice, row.currencyCode);
    dto.sourceUnitPrice =
      row.sourceCurrencyCode && row.sourceUnitPrice !== null
        ? CurrencyAmountDto.from(row.sourceUnitPrice, row.sourceCurrencyCode)
        : null;
    dto.sourceContentUnitPrice =
      row.sourceCurrencyCode && row.sourceContentUnitPrice !== null
        ? CurrencyAmountDto.from(row.sourceContentUnitPrice, row.sourceCurrencyCode)
        : null;
    dto.schemeBuyQty = row.schemeBuyQty;
    dto.schemeFreeQty = row.schemeFreeQty;
    dto.hasScheme = row.hasScheme;
    return dto;
  }
}

export type PurchaseOrderItemWithRatiosDto = PurchaseOrderItemDto & { displayUnitRatios: DisplayUnitRatios };
