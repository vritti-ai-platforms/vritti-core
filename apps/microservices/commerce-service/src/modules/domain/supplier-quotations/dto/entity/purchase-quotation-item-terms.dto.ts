import type { SupplierPriceScale } from '@/db/schema';
import type { PurchaseQuotationItemTermsRow } from '../../repositories/supplier-quotations.repository';

export class PurchaseQuotationItemTermsDto {
  id: string;
  quotationId: string;
  supplierId: string;
  purchaseItemId: string | null;
  inventoryItemId: string;
  uomId: string;
  currencyCode: string;
  unitPrice: bigint;
  // What the quoted price charges for the content, null for a price of the goods themselves
  contentUomId: string | null;
  contentUnitPrice: bigint | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The quoted price's quantity breaks, lowest quantity first
  scales: SupplierPriceScale[];

  // Maps a posted quotation line to the terms an allocation copies; the price stays in minor units
  static from(row: PurchaseQuotationItemTermsRow): PurchaseQuotationItemTermsDto {
    const dto = new PurchaseQuotationItemTermsDto();
    dto.id = row.id;
    dto.quotationId = row.quotationId;
    dto.supplierId = row.supplierId;
    dto.purchaseItemId = row.purchaseItemId;
    dto.inventoryItemId = row.inventoryItemId;
    dto.uomId = row.uomId;
    dto.currencyCode = row.currencyCode;
    dto.unitPrice = row.unitPrice;
    dto.contentUomId = row.contentUomId;
    dto.contentUnitPrice = row.contentUnitPrice;
    dto.schemeBuyQty = row.schemeBuyQty;
    dto.schemeFreeQty = row.schemeFreeQty;
    dto.scales = row.scales;
    return dto;
  }
}
