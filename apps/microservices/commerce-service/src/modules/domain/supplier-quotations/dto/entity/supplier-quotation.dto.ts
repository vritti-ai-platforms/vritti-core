import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { ContentPriceViewDto } from '../../../uom-conversions/dto/entity/content-price-view.dto';
import type { SupplierQuotationItemRow, SupplierQuotationRow } from '../../repositories/supplier-quotations.repository';

export const SupplierQuotationStatusValues = {
  DRAFT: 'DRAFT' as const,
  POSTED: 'POSTED' as const,
};
export type SupplierQuotationStatus =
  (typeof SupplierQuotationStatusValues)[keyof typeof SupplierQuotationStatusValues];

export const SupplierQuotationValidityValues = {
  CURRENT: 'CURRENT' as const,
  UPCOMING: 'UPCOMING' as const,
  EXPIRED: 'EXPIRED' as const,
};

export class SupplierQuotationDto {
  id: string;
  supplierId: string;
  supplierName: string;
  purchaseId: string | null;
  purchaseNumber: string | null;
  purchasingOrganizationId: string;
  quotationNumber: string;
  quotationDate: string;
  currencyCode: string;
  validFrom: string;
  validTo: string | null;
  note: string | null;
  // Draft until posted; the lines and validity are fixed from then on
  status: SupplierQuotationStatus;
  postedAt: string | null;
  postedBy: string | null;
  createdAt: string;
  updatedAt: string;

  static from(row: SupplierQuotationRow): SupplierQuotationDto {
    const dto = new SupplierQuotationDto();
    dto.id = row.id;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName;
    dto.purchaseId = row.purchaseId ?? null;
    dto.purchaseNumber = row.purchaseNumber ?? null;
    dto.purchasingOrganizationId = row.purchasingOrganizationId;
    dto.quotationNumber = row.quotationNumber;
    dto.quotationDate = row.quotationDate;
    dto.currencyCode = row.currencyCode;
    dto.validFrom = row.validFrom;
    dto.validTo = row.validTo ?? null;
    dto.note = row.note ?? null;
    dto.postedAt = row.postedAt?.toISOString() ?? null;
    dto.postedBy = row.postedBy ?? null;
    dto.status = row.postedAt ? SupplierQuotationStatusValues.POSTED : SupplierQuotationStatusValues.DRAFT;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}

export class SupplierQuotationItemDto {
  id: string;
  inventoryItemId: string;
  uomId: string;
  inventoryItemName: string;
  supplierItemCode: string | null;
  uomSymbol: string;
  unitPrice: CurrencyAmountDto;
  // What the price charges for the content, null for a price of the goods themselves
  contentPrice: ContentPriceViewDto | null;
  mrpId: string | null;
  mrp: CurrencyAmountDto | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  // The quoted price's quantity breaks, lowest quantity first
  scales: { fromQty: number; unitPrice: CurrencyAmountDto; contentUnitPrice: CurrencyAmountDto | null }[];

  static from(row: SupplierQuotationItemRow): SupplierQuotationItemDto {
    const dto = new SupplierQuotationItemDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.uomId = row.uomId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.supplierItemCode = row.supplierItemCode ?? null;
    dto.uomSymbol = row.uomSymbol;
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, row.currencyCode);
    dto.contentPrice = ContentPriceViewDto.from(row, row.currencyCode);
    dto.mrpId = row.matchingMrpId;
    dto.mrp = row.mrp !== null ? CurrencyAmountDto.from(row.mrp, row.currencyCode) : null;
    dto.schemeBuyQty = row.schemeBuyQty ?? null;
    dto.schemeFreeQty = row.schemeFreeQty ?? null;
    dto.scales = row.scales.map((scale) => ({
      fromQty: scale.fromQty,
      unitPrice: CurrencyAmountDto.from(BigInt(scale.unitPrice), row.currencyCode),
      contentUnitPrice:
        scale.contentUnitPrice === null
          ? null
          : CurrencyAmountDto.from(BigInt(scale.contentUnitPrice), row.currencyCode),
    }));
    return dto;
  }
}

export class SupplierQuotationDetailDto extends SupplierQuotationDto {
  items: SupplierQuotationItemDto[];

  static fromDetail(entity: SupplierQuotationRow, items: SupplierQuotationItemRow[]): SupplierQuotationDetailDto {
    const dto = new SupplierQuotationDetailDto();
    Object.assign(dto, SupplierQuotationDto.from(entity));
    dto.items = items.map(SupplierQuotationItemDto.from);
    return dto;
  }
}
