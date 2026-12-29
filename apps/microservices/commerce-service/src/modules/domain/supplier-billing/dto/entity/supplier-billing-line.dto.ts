import { ContentPriceViewDto } from '@domain/uom-conversions/dto/entity/content-price-view.dto';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { type BilledCostCategory, type SupplierBillingLineType, SupplierBillingLineTypeValues } from '@/db/schema';
import type { SupplierBillingLineRow } from '../../repositories/supplier-billing-lines.repository';
import type { SupplierBillingHoldDto } from './supplier-billing-hold.dto';

export class SupplierBillingLineDto {
  id: string;
  supplierBillingId: string;
  lineType: SupplierBillingLineType;
  purchaseOrderItemId: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
  goodsReceiptItemId: string | null;
  goodsReceiptId: string | null;
  grNumber: string | null;
  goodsReceiptLotId: string | null;
  // What a line settling a delivery cost settles, and whether it is freight, insurance or customs
  deliveryCostReceiptId: string | null;
  deliveryCostCategory: BilledCostCategory | null;
  // The import consignment whose cost or duty the line charges
  importConsignmentCostId: string | null;
  customsDeclarationId: string | null;
  importConsignmentId: string | null;
  importConsignmentNumber: string | null;
  declarationNumber: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  mrp: CurrencyAmountDto;
  inventoryItemId: string | null;
  inventoryItemName: string | null;
  uomId: string | null;
  uomSymbol: string | null;
  primaryUomSymbol: string | null;
  invoicedQty: number | null;
  freeQty: number | null;
  invoicedPrimaryQty: number | null;
  freePrimaryQty: number | null;
  description: string | null;
  unitPrice: CurrencyAmountDto;
  // What the line charges for the content of the goods and how much content it invoices; null for a price of the goods
  contentPrice: ContentPriceViewDto | null;
  contentQty: number | null;
  discountAmount: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  lineTotal: CurrencyAmountDto;
  // Whether it bills goods that are not received yet, and whether we refused it
  isAwaitingGoods: boolean;
  isRefused: boolean;
  varianceAmount: CurrencyAmountDto;
  holds: SupplierBillingHoldDto[];

  // Shapes a line; its batch, expiry and MRP are the receipt lot's, the MRP in the legal entity's currency
  static from(
    row: SupplierBillingLineRow,
    holds: SupplierBillingHoldDto[],
    currencyCode: string,
    leCurrencyCode: string,
  ): SupplierBillingLineDto {
    const dto = new SupplierBillingLineDto();
    dto.id = row.id;
    dto.supplierBillingId = row.supplierBillingId;
    dto.lineType = row.lineType;
    dto.purchaseOrderItemId = row.purchaseOrderItemId;
    dto.purchaseOrderId = row.purchaseOrderId;
    dto.poNumber = row.poNumber;
    dto.goodsReceiptItemId = row.goodsReceiptItemId;
    dto.goodsReceiptId = row.goodsReceiptId;
    dto.grNumber = row.grNumber;
    dto.goodsReceiptLotId = row.goodsReceiptLotId;
    dto.deliveryCostReceiptId = row.deliveryCostReceiptId;
    dto.deliveryCostCategory = row.deliveryCostCategory;
    dto.importConsignmentCostId = row.importConsignmentCostId;
    dto.customsDeclarationId = row.customsDeclarationId;
    dto.importConsignmentId = row.importConsignmentId;
    dto.importConsignmentNumber = row.importConsignmentNumber;
    dto.declarationNumber = row.declarationNumber;
    dto.lotNumber = row.lotNumber;
    dto.expiryDate = row.expiryDate;
    dto.mrp = CurrencyAmountDto.from(row.mrp ?? 0n, leCurrencyCode);
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.invoicedQty = row.invoicedQty;
    dto.freeQty = row.freeQty;
    dto.invoicedPrimaryQty = row.invoicedPrimaryQty;
    dto.freePrimaryQty = row.freePrimaryQty;
    dto.description = row.description;
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(row, currencyCode);
    dto.contentQty = row.contentQty;
    dto.discountAmount = CurrencyAmountDto.from(row.discountAmount, currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, currencyCode);
    dto.lineTotal = CurrencyAmountDto.from(row.lineTotal, currencyCode);
    dto.isAwaitingGoods = row.lineType === SupplierBillingLineTypeValues.ITEM && row.goodsReceiptItemId === null;
    dto.isRefused = row.isRefused;
    dto.varianceAmount = CurrencyAmountDto.from(row.varianceAmount, leCurrencyCode);
    dto.holds = holds;
    return dto;
  }
}
